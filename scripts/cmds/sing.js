const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

// -sing via y2-mate.sc first (user request 2026-12-18), existing providers
// as fallback. y2-mate flow (from its /js/y2mate.js): scrape apiKey from
// homepage -> eta.etacloud.org/api/v1/auth -> /api/v1/init (Bearer) ->
// convertURL&v=<id>&f=mp3|mp4 (one redirect hop) -> poll progressURL
// until progress>=3 -> downloadURL&v=<id>&f=<fmt>&r=y2-mate.sc.
// Verified locally 2026-12-18 with "alfaz": real MP3 (ID3, audio/mpeg).
//
// -sing fix (2026-12-18): the old MahMUD /api/sing endpoint returns 404 for
// every version (v1-v8) and /api/ytb/get returns 500, so a single endpoint
// is not enough. Search uses the still-working MahMUD /api/ytb/search
// (same as song.js/video.js) with Siputzx + youtube.com scrape fallbacks
// (same scrape as ytb.js). Download tries several free providers in order
// and validates the file before sending, so one dead API no longer breaks
// the whole command.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const MAX_BYTES = 25 * 1024 * 1024; // Messenger attachment limit
const MIN_BYTES = 50 * 1024;

const baseApiUrl = async () => {
  const { data } = await axios.get(
    "https://raw.githubusercontent.com/mahmud-aura-dev/HINATA/main/baseApiUrl.json",
    { timeout: 15000 }
  );
  const m = data.mahmud;
  return Array.isArray(m) ? m[0] : m;
};

function extractVideoId(input) {
  const m = String(input).match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/|v\/|live\/))([A-Za-z0-9_-]{11})/
  );
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(String(input).trim())) return String(input).trim();
  return null;
}

function parseDuration(time) {
  if (!time) return null;
  const parts = String(time).split(":").map(Number);
  if (parts.some(isNaN)) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

async function searchMahmud(query) {
  const base = await baseApiUrl();
  const { data } = await axios.get(`${base}/api/ytb/search`, {
    params: { q: query },
    timeout: 30000,
    headers: { "User-Agent": UA }
  });
  const r = (data.results || [])[0];
  if (!r || !r.id) throw new Error("no results");
  return { id: r.id, title: r.title || query, time: r.time || null };
}

async function searchSiputzx(query) {
  const { data } = await axios.get("https://api.siputzx.my.id/api/s/youtube", {
    params: { query },
    timeout: 30000,
    headers: { "User-Agent": UA }
  });
  const r = (data.data || []).find(x => x.videoId || x.id);
  if (!r) throw new Error("no results");
  return { id: r.videoId || r.id, title: r.title || query, time: r.duration || r.time || null };
}

async function searchScrape(query) {
  // Same method as ytb.js
  const { data } = await axios.get("https://www.youtube.com/results", {
    params: { search_query: query },
    timeout: 30000,
    headers: { "User-Agent": UA, "Accept-Language": "en-US" }
  });
  const html = String(data);
  const m = html.match(
    /"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"\}\]/
  );
  if (!m) throw new Error("no results");
  let title = query;
  try { title = JSON.parse(`"${m[2]}"`); } catch (e) {}
  return { id: m[1], title, time: null };
}

async function search(query) {
  const errors = [];
  // Scrape first: ~1s locally vs ~16s for the search APIs (2026-12-18).
  for (const fn of [searchScrape, searchMahmud, searchSiputzx]) {
    try { return await fn(query); }
    catch (e) { errors.push(`${fn.name}: ${e.message}`); }
  }
  throw new Error(errors.join(" | "));
}

// Recursively find a plausible download URL in a provider JSON response.
function findDownloadUrl(obj, type) {
  const ext = type === "video" ? /\.(mp4|webm|mkv)(\?|$)/i : /\.(mp3|m4a|opus|ogg|webm)(\?|$)/i;
  const preferredKeys = /download|audio|video|media|stream|mp3|mp4|link|url|file/i;
  let fallback = null;
  const seen = new Set();
  function walk(node, keyHint) {
    if (!node || typeof node !== "object" || seen.has(node)) return null;
    seen.add(node);
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string" && /^https?:\/\//.test(v)) {
        if (/youtube\.com|youtu\.be|ytimg\.com/.test(v)) continue;
        if (ext.test(v) && preferredKeys.test(k)) return v;
        if (preferredKeys.test(k) && !fallback) fallback = v;
        else if (ext.test(v) && !fallback) fallback = v;
      } else if (v && typeof v === "object") {
        const hit = walk(v, k);
        if (hit) return hit;
      }
    }
    return null;
  }
  return walk(obj, "") || fallback;
}

async function downloadToFile(url, filePath, timeout = 120000) {
  // Chunked Range download: googlevideo links terminate/throttle a plain
  // full-file GET from datacenter IPs, but 1MB range chunks go through.
  const CHUNK = 1024 * 1024;
  let size = 0;
  let total = null;
  const writer = fs.createWriteStream(filePath);
  try {
    for (let start = 0; total === null || start < total; start += CHUNK) {
      const end = total === null ? CHUNK - 1 : Math.min(start + CHUNK - 1, total - 1);
      let res;
      for (let attempt = 0; ; attempt++) {
        try {
          res = await axios.get(url, {
            responseType: "arraybuffer",
            timeout: 60000,
            maxRedirects: 5,
            headers: { "User-Agent": UA, Range: `bytes=${start}-${end}` },
            validateStatus: s => s >= 200 && s < 300
          });
          break;
        } catch (e) {
          if (attempt >= 1) throw e;
        }
      }
      const ct = String(res.headers["content-type"] || "");
      if (/application\/json|text\/html/.test(ct)) throw new Error(`not media (${ct})`);
      const buf = Buffer.from(res.data);
      if (res.status === 200) {
        // Server ignored Range and sent the whole file at once.
        if (buf.length > MAX_BYTES) throw new Error("file too large (>25MB)");
        writer.write(buf);
        size = buf.length;
        break;
      }
      const range = String(res.headers["content-range"] || "").match(/\/(\d+)\s*$/);
      if (range) total = parseInt(range[1], 10);
      if (total !== null && total > MAX_BYTES) throw new Error("file too large (>25MB)");
      if (!buf.length) break;
      writer.write(buf);
      size += buf.length;
      if (size > MAX_BYTES) throw new Error("file too large (>25MB)");
      if (total === null) break; // no length info; single chunk is all we can trust
    }
  } finally {
    writer.end();
  }
  await new Promise(resolve => writer.on("finish", resolve));
  if (size < MIN_BYTES) throw new Error(`file too small (${size} bytes)`);
  // Reject JSON/HTML error bodies saved as media
  const fd = fs.openSync(filePath, "r");
  const head = Buffer.alloc(16);
  fs.readSync(fd, head, 0, 16, 0);
  fs.closeSync(fd);
  const first = head.toString("utf8").trimStart()[0];
  if (first === "{" || first === "<") throw new Error("provider returned an error page");
  return size;
}


// ---- y2-mate.sc (primary) ----
async function downloadY2Mate(videoId, type, filePath) {
  const fmt = type === "video" ? "mp4" : "mp3";
  const headers = {
    "User-Agent": UA,
    Referer: "https://y2-mate.sc/",
    Origin: "https://y2-mate.sc"
  };
  const getJson = async (url, extra = {}) => {
    const { data } = await axios.get(url, {
      timeout: 60000, headers, validateStatus: st => st >= 200 && st < 300, ...extra
    });
    return data;
  };
  const withParams = (url, params) => {
    const clean = String(url).split("&v=")[0];
    const sep = clean.includes("?") ? "&" : "?";
    const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
    return `${clean}${sep}${qs}`;
  };

  // 1) apiKey is embedded (reversed + base64) in the homepage inline script.
  const { data: home } = await axios.get("https://y2-mate.sc/", { timeout: 30000, headers });
  const m = String(home).match(/apiKey\s*=\s*atob\('([^']+)'\.split\(''\)\.reverse\(\)\.join\(''\)\)/);
  if (!m) throw new Error("y2-mate apiKey not found (site restricted?)");
  const apiKey = Buffer.from(m[1].split("").reverse().join(""), "base64").toString("utf8");

  let downloadURL = null;
  let progressURL = null;
  let geo = null;
  try {
    // 2) auth -> key, 3) init (Bearer) -> convertURL
    const auth = await getJson(`https://eta.etacloud.org/api/v1/auth?api_key=${encodeURIComponent(apiKey)}&_=${Date.now()}`);
    if (!auth || auth.err > 0 || !auth.key) throw new Error(`y2-mate auth err ${auth && auth.err}`);
    geo = auth.geo;
    const init = await getJson(`https://eta.etacloud.org/api/v1/init?_=${Date.now()}`, {
      headers: { ...headers, Authorization: `Bearer ${auth.key}` }
    });
    if (!init || init.error > 0 || !init.convertURL) throw new Error(`y2-mate init error ${init && init.error}`);

    // 4) convert (first response is normally a redirect to a convert host)
    let convertURL = init.convertURL;
    for (let hop = 0; hop < 3; hop++) {
      const d = await getJson(withParams(convertURL, { v: videoId, f: fmt, _: Date.now() }));
      if (!d || d.error > 0) throw new Error(`y2-mate convert error ${d && d.error}`);
      if (d.redirect == 1 && d.redirectURL && hop === 0) { convertURL = d.redirectURL; continue; }
      downloadURL = d.downloadURL || null;
      progressURL = d.progressURL || null;
      break;
    }
  } catch (e) {
    // Site's own fallback ("internal" in y2mate.js) when auth/init fails.
    const d = await getJson(
      `https://fancy-sea-5d3d.holy-breeze-fec5.workers.dev/?m=i&k=${encodeURIComponent(apiKey)}&v=${videoId}&f=${fmt}&_=${Date.now()}`
    );
    if (!d || d.error > 0) throw new Error(`y2-mate fallback error ${(d && d.error) || e.message}`);
    downloadURL = d.downloadURL || null;
    progressURL = d.progressURL || null;
  }
  if (!downloadURL) throw new Error("y2-mate: no downloadURL");

  // 5) poll progress until done (site fakes this when geo=1, but real
  // polling works; if polling errors under geo, wait like the site does).
  if (progressURL) {
    const started = Date.now();
    for (let i = 0; i < 40; i++) {
      try {
        const pr = await getJson(withParams(progressURL, { _: Date.now() }), { timeout: 30000 });
        if (pr && pr.error > 0) throw new Error(`y2-mate progress error ${pr.error}`);
        if (pr && pr.progress >= 3) break;
      } catch (e) {
        if (!geo) throw e;
        const wait = 9000 - (Date.now() - started);
        if (wait > 0) await new Promise(r => setTimeout(r, wait));
        break;
      }
      if (i === 39) throw new Error("y2-mate progress timeout");
      await new Promise(r => setTimeout(r, 3000));
    }
  }

  // 6) final download (site appends v/f/r)
  const finalUrl = withParams(downloadURL, { v: videoId, f: fmt, r: "y2-mate.sc" });
  return downloadToFile(finalUrl, filePath, 150000);
}

// Each provider: returns a direct media URL, or downloads straight to filePath.
function providers(videoId, type) {
  const ytUrl = `https://youtu.be/${videoId}`;
  // Provider's published free-tier key; override with env if it ever changes.
  const nexKey = process.env.NEXORACLE_APIKEY || "free_key@maher_apis";
  const list = [
    {
      name: "y2-mate",
      custom: (filePath) => downloadY2Mate(videoId, type, filePath)
    },
    {
      // Verified working 2026-12-18: yt-audio -> mp3 link, yt-video2 -> 480p mp4
      name: "nexoracle",
      url: `https://api.nexoracle.com/downloader/${type === "video" ? "yt-video2" : "yt-audio"}?apikey=${encodeURIComponent(nexKey)}&url=${encodeURIComponent(ytUrl)}`
    },
    {
      name: "davidcyril",
      url: `https://api.davidcyriltech.my.id/download/${type === "video" ? "ytmp4" : "ytmp3"}?url=${encodeURIComponent(ytUrl)}`
    },
    {
      name: "ryzendesu",
      url: `https://api.ryzendesu.vip/api/downloader/${type === "video" ? "ytmp4" : "ytmp3"}?url=${encodeURIComponent(ytUrl)}`
    },
    {
      name: "vreden",
      url: `https://api.vreden.my.id/api/${type === "video" ? "ytmp4" : "ytmp3"}?url=${encodeURIComponent(ytUrl)}`
    },
    {
      name: "mahmud-ytb",
      json: async () => {
        const base = await baseApiUrl();
        const { data } = await axios.get(`${base}/api/ytb/get`, {
          params: { id: videoId, type },
          timeout: 60000,
          headers: { "User-Agent": UA }
        });
        return data;
      }
    }
  ];
  if (type === "video") {
    // Same all-downloader autolink.js / tiktok.js use; streams the file directly.
    list.push({
      name: "eryxenx-alldl",
      direct: `https://eryxenx.agi.bd/api/alldl?url=${encodeURIComponent(ytUrl)}`
    });
  }
  return list;
}

async function fetchMedia(videoId, type, filePath) {
  const errors = [];
  for (const p of providers(videoId, type)) {
    try {
      if (p.custom) {
        await p.custom(filePath);
        return p.name;
      }
      if (p.direct) {
        await downloadToFile(p.direct, filePath, 150000);
        return p.name;
      }
      let data;
      if (p.json) {
        data = await p.json();
      } else {
        const res = await axios.get(p.url, {
          timeout: p.name === "nexoracle" ? 150000 : 45000,
          headers: { "User-Agent": UA },
          validateStatus: s => s >= 200 && s < 300
        });
        data = res.data;
      }
      const dl = typeof data === "string" ? null : findDownloadUrl(data, type);
      if (!dl) throw new Error("no download link in response");
      await downloadToFile(dl, filePath);
      return p.name;
    } catch (e) {
      errors.push(`${p.name}: ${e.response ? "HTTP " + e.response.status : e.message}`);
      try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch (_) {}
    }
  }
  throw new Error(errors.join(" | "));
}

module.exports = {
  config: {
    name: "sing",
    version: "10.0",
    author: "Excited OVI",
    countDown: 10,
    role: 0,
    description: "Download song audio/video from YouTube by name or link",
    category: "music",
    guide: {
      en: "   {pn} <song name>: Download audio"
        + "\n   {pn} -v <name>: Download video"
        + "\n   {pn} <youtube link>: Download from link"
    }
  },
  langs: {
    en: {
      noInput: "× Baby, please provide a song or video name.",
      success: "✅ | 𝐇𝐞𝐫𝐞'𝐬 𝐲𝐨𝐮𝐫 𝐬𝐨𝐧𝐠 𝐛𝐚𝐛𝐲\n• 𝐓𝐢𝐭𝐥𝐞: %1\n• 𝐓𝐲𝐩𝐞: %2",
      tooLong: "× গানটা অনেক লম্বা (%1), Messenger-এ পাঠানো যাবে না। ছোট গান দাও।",
      error: "× গানটা download করা যায়নি। আবার চেষ্টা করো বা অন্য নাম দাও।\n•WhatsApp: 01930177797"
    }
  },
  onStart: async function ({ api, event, args, message, getLang }) {
    const { messageID } = event;
    try {
      if (args[0] === "list") {
        return message.reply(
          "• 𝐒𝐢𝐧𝐠 providers: y2-mate, nexoracle, davidcyril, ryzendesu, vreden, mahmud-ytb"
          + "\nএকটা বন্ধ থাকলে bot নিজে পরেরটা চেষ্টা করে।"
        );
      }

      // Old syntax kept: optional vN version token (ignored now), -v = video
      if (args[0] && /^(v\d+|version\d+|-v\d+)$/i.test(args[0])) args.shift();
      let type = "audio";
      if (args[0] === "-v" || args[0] === "video") {
        type = "video";
        args.shift();
      }

      const input = args.join(" ").trim();
      if (!input) return message.reply(getLang("noInput"));

      api.setMessageReaction("⌛", messageID, () => {}, true);

      let video;
      const directId = extractVideoId(input);
      if (directId) {
        video = { id: directId, title: input, time: null };
      } else {
        video = await search(input);
      }

      const secs = parseDuration(video.time);
      if (secs && secs > 20 * 60) {
        api.setMessageReaction("❌", messageID, () => {}, true);
        return message.reply(getLang("tooLong", video.time));
      }

      const ext = type === "video" ? "mp4" : "mp3";
      const filePath = path.join(os.tmpdir(), `sing_${Date.now()}_${Math.floor(Math.random() * 1e6)}.${ext}`);
      try {
        await fetchMedia(video.id, type, filePath);
        await message.reply({
          body: getLang("success", video.title, type),
          attachment: fs.createReadStream(filePath)
        });
        api.setMessageReaction("✅", messageID, () => {}, true);
      } finally {
        try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch (_) {}
      }
    } catch (error) {
      console.error("[sing]", error.message);
      api.setMessageReaction("❌", messageID, () => {}, true);
      return message.reply(getLang("error"));
    }
  }
};

// Exported for local testing only; harmless to the bot loader.
module.exports._test = { extractVideoId, parseDuration, findDownloadUrl, search, fetchMedia, providers, downloadY2Mate };
