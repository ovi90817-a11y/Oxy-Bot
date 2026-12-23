const { loadImage, createCanvas } = require("canvas");
const fs = require("fs-extra");
const axios = require("axios");
const path = require("path");
const { execFile } = require("child_process");

// Never let a slow Facebook CDN / API / ffmpeg call hang the command
// forever (bot reacted but never replied). Every external await is timed.
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((res) => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

// User video template (assets/video/hack-template.mp4, 640x360, 4.2s):
// Facebook profile window in the middle, terminal panels on both sides,
// [ HACKED ] + "System Alert / Hacking complete!" popup at the end.
// The target's avatar/name/UID are drawn over the template's original
// person everywhere they appear: profile circle, name + ID line, address
// bar URL, right panel "Finding target <uid>" / "Logged in: <name>",
// the scrolling code on the left (const target / const uid lines), and
// the end popup "Target: <name>". Like -hack2, the FULL profile is the
// target's: their real cover photo over the window's cover area (or
// their profile photo blurred as cover when Facebook hides the cover),
// and their real bio in the Intro box (the template's fake Intro lines
// are always covered; no bio from Facebook means the box stays empty
// under the "Intro" heading — never a fake bio). The template's
// [ HACKED ] band appears over the cover at the end, so it is redrawn
// in the popup overlay on top of the new cover. "Prank Tool" and
// "Password : prank-only" stay as they are in the template.
const W = 640, H = 360;
const POPUP_AT = 2.6; // seconds, when the System Alert popup appears
const CODE_W = 171, CODE_H = 220, CODE_X = 2, CODE_Y = 18;
const CODE_LINE_H = 11;

function fitFont(ctx, text, maxWidth, baseSize, weight, family) {
  let size = baseSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > 6 && ctx.measureText(text).width > maxWidth) {
    size -= 0.5;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
}

// Draw img cover-fit into a rect (centre crop), optionally blurred by
// shrinking it to a tiny offscreen canvas and scaling back up.
function drawCoverFit(ctx, img, x, y, w, h, blur) {
  let src = img, sw = img.width, sh = img.height;
  if (blur) {
    try {
      const tiny = createCanvas(48, 18);
      const tctx = tiny.getContext("2d");
      const ts = Math.max(48 / sw, 18 / sh);
      tctx.drawImage(img, (48 - sw * ts) / 2, (18 - sh * ts) / 2, sw * ts, sh * ts);
      src = tiny; sw = 48; sh = 18;
    } catch { /* fall through with the sharp image */ }
  }
  const s = Math.max(w / sw, h / sh);
  ctx.drawImage(src, x + (w - sw * s) / 2, y + (h - sh * s) / 2, sw * s, sh * s);
}

// Cover area of the profile window (measured on the template frame).
const COVER = { x: 176, y: 58, w: 288, h: 105 };
function drawCover(ctx, coverImg, avatarImg) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(COVER.x, COVER.y, COVER.w, COVER.h);
  ctx.clip();
  if (coverImg) {
    // The target's real cover photo, sharp, fully covering the old one.
    drawCoverFit(ctx, coverImg, COVER.x, COVER.y, COVER.w, COVER.h, false);
  } else if (avatarImg) {
    // Facebook did not give a cover photo (privacy / unavailable), so
    // the profile photo itself, enlarged and blurred, becomes the cover.
    drawCoverFit(ctx, avatarImg, COVER.x, COVER.y, COVER.w, COVER.h, true);
    ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
    ctx.fillRect(COVER.x, COVER.y, COVER.w, COVER.h);
  } else {
    const grad = ctx.createLinearGradient(COVER.x, COVER.y, COVER.x + COVER.w, COVER.y + COVER.h);
    grad.addColorStop(0, "#1877f2");
    grad.addColorStop(1, "#0a3d91");
    ctx.fillStyle = grad;
    ctx.fillRect(COVER.x, COVER.y, COVER.w, COVER.h);
  }
  ctx.restore();
}

// Wrap the bio to at most maxLines lines, ellipsising the rest.
// ctx.font must already be set. Returns [] when there is no bio.
function wrapBio(ctx, text, maxWidth, maxLines) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width <= maxWidth) { line = trial; continue; }
    if (line) lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);
  const joined = lines.join(" ");
  if (joined.length < clean.length || lines.some((l) => ctx.measureText(l).width > maxWidth)) {
    let last = lines[lines.length - 1] || "";
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1).trimEnd();
    lines[lines.length - 1] = `${last}…`;
  }
  return lines.slice(0, maxLines);
}

function drawAvatar(ctx, img, name) {
  const cx = 218, cy = 164, r = 32;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
  ctx.clip();
  if (img) {
    const s = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s);
  } else {
    ctx.fillStyle = "#1877f2"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(r * 0.9)}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText((name || "?").trim().charAt(0).toUpperCase() || "?", cx, cy + 1);
  }
  ctx.restore();
}

// Everything that is on screen for the whole video.
function drawMainOverlay(ctx, name, uid, avatarImg, extras = {}) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Full profile: the target's cover photo over the window's cover
  // area (the old template cover must not show through).
  drawCover(ctx, extras.coverImg || null, avatarImg);

  // Address bar URL
  ctx.fillStyle = "#f0f1f4";
  ctx.fillRect(212, 23, 182, 15);
  const url = `facebook.com/profile.php?id=${uid}`;
  fitFont(ctx, url, 178, 9, "400", "Arial, sans-serif");
  ctx.fillStyle = "#333333";
  ctx.fillText(url, 215, 34);

  // Profile name + ID (white header)
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(258, 162, 172, 32);
  fitFont(ctx, name, 166, 17, "bold", "Arial, sans-serif");
  ctx.fillStyle = "#050505";
  ctx.fillText(name, 261, 178);
  const idLine = `ID: ${uid}`;
  fitFont(ctx, idLine, 166, 10, "400", "Arial, sans-serif");
  ctx.fillStyle = "#606770";
  ctx.fillText(idLine, 262, 190);

  drawAvatar(ctx, avatarImg, name);

  // Right panel: "Finding target <uid>" and "Logged in: <name>"
  ctx.fillStyle = "#0a0c10";
  ctx.fillRect(527, 146, 75, 13);
  ctx.fillRect(523, 179, 79, 13);
  ctx.fillStyle = "#e8eef2";
  fitFont(ctx, String(uid), 70, 10, "bold", "Arial, sans-serif");
  ctx.fillText(String(uid), 529, 156);
  fitFont(ctx, name, 74, 10, "bold", "Arial, sans-serif");
  ctx.fillText(name, 525, 189);

  // Intro box: always cover the template's fake lines ("Lives in: The
  // Matrix" etc.) so they never pass as the target's info. The real
  // bio goes here when Facebook gives it; otherwise the box stays
  // empty under the template's "Intro" heading. Never a fake bio.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(184, 258, 94, 56);
  ctx.font = "400 9px Arial, sans-serif";
  ctx.fillStyle = "#4b4f56";
  wrapBio(ctx, extras.bio, 86, 4).forEach((line, i) => {
    ctx.fillText(line, 188, 270 + i * 12);
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y); ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr); ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h); ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr); ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

// End popup (only from POPUP_AT seconds): the template's [ HACKED ]
// band redrawn over the new cover (the cover overlay would otherwise
// hide the band baked into the template), and the whole "System Alert
// / Hacking complete! / Target: <name>" popup redrawn at its measured
// template position (x208-433, y256-317) — the main overlay's Intro
// erase rect sits above the video and would otherwise cover the
// popup's left side.
function drawPopupOverlay(ctx, name) {
  ctx.fillStyle = "rgba(5, 8, 16, 0.78)";
  ctx.fillRect(COVER.x, 97, COVER.w, 28);
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ff2a2a";
  ctx.fillText("[ HACKED ]", COVER.x + COVER.w / 2, 112);

  // Popup shadow + body + red title bar
  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  roundRectPath(ctx, 210, 259, 226, 62, 5); ctx.fill();
  ctx.fillStyle = "#ffffff";
  roundRectPath(ctx, 208, 256, 226, 62, 5); ctx.fill();
  ctx.save();
  roundRectPath(ctx, 208, 256, 226, 62, 5); ctx.clip();
  ctx.fillStyle = "#c0392b";
  ctx.fillRect(208, 256, 226, 13);
  ctx.restore();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = "bold 9px Arial, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("System Alert", 215, 266);

  // Warning icon
  ctx.beginPath(); ctx.arc(228, 292, 9, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = "#f5b301"; ctx.fill();
  ctx.font = "bold 12px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("!", 228, 296);

  ctx.textAlign = "left";
  ctx.font = "bold 12px Arial, sans-serif";
  ctx.fillStyle = "#050505";
  ctx.fillText("Hacking complete!", 244, 290);
  const targetLine = `Target: ${name}`;
  fitFont(ctx, targetLine, 140, 11, "400", "Arial, sans-serif");
  ctx.fillStyle = "#4b4f56";
  ctx.fillText(targetLine, 244, 304);

  // OK button
  ctx.fillStyle = "#1877f2";
  roundRectPath(ctx, 388, 298, 38, 14, 3); ctx.fill();
  ctx.font = "bold 9px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("OK", 407, 308);
}

function codeLines(name, uid) {
  const shortName = String(name).length > 18 ? String(name).slice(0, 18) : String(name);
  return [
    [`const target = "${shortName}";`, "#ffa657"],
    [`const uid = "${uid}";`, "#ffa657"],
    ["$.ajax({", "#c9d1d9"],
    [`  url: "/api/hack/" + uid,`, "#a5d6ff"],
    [`  method: "POST"`, "#a5d6ff"],
    ["}).done(function(response) {", "#c9d1d9"],
    ["  for (var i = 0; i < response.length; i++) {", "#ff7b72"],
    ["    var layer = L.marker(", "#c9d1d9"],
    ["      [response[i].latitude, response[i].lng]);", "#79c0ff"],
    ["    layer.addTo(group);", "#c9d1d9"],
    ["    layer.bindPopup(", "#c9d1d9"],
    [`      "<p>Target: " + target + "</p>" +`, "#a5d6ff"],
    [`      "<p>Status: HACKED x_x</p>" +`, "#a5d6ff"],
    [`      "<p>Reason: too much fun</p>");`, "#a5d6ff"],
    ["  }", "#c9d1d9"],
    [`  $("select").change(function() {`, "#c9d1d9"],
    [`    status = "hacked";`, "#7ee787"],
    ["  });", "#c9d1d9"],
    ["});", "#c9d1d9"],
    ["// access token revoked ✓", "#8b949e"],
    ["// friends removed ✓ posts deleted ✓", "#8b949e"],
    ["// rip", "#8b949e"],
    ["fb.login(target);", "#d2a8ff"],
    [`firewall.bypass("lol");`, "#d2a8ff"],
    ["while (true) { hack(target); }", "#ff7b72"],
    [`// password: "123456" (lmao)`, "#8b949e"],
    ["// !!! account hack protocol", "#8b949e"]
  ];
}

// Tall code image; ffmpeg crops a CODE_H window that scrolls down it,
// wrapping every CODE_PERIOD px (content repeats), like the template.
const CODE_PERIOD = 27 * CODE_LINE_H; // 27 lines
function drawCodeOverlay(ctx, name, uid) {
  ctx.fillStyle = "#0a0b10";
  ctx.fillRect(0, 0, CODE_W, CODE_H + CODE_PERIOD);
  ctx.font = "8px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const lines = codeLines(name, uid);
  for (let rep = 0; rep < 2; rep++) {
    lines.forEach(([text, color], i) => {
      ctx.fillStyle = color;
      ctx.fillText(text, 4, rep * CODE_PERIOD + i * CODE_LINE_H + 9);
    });
  }
}

function makeOverlayPng(draw, width, height) {
  const canvas = createCanvas(width, height);
  draw(canvas.getContext("2d"));
  return canvas.toBuffer("image/png");
}

const SILHOUETTE = ["143086968-2856368904622192", "silhouette", "default_profile", "profile_pic_default"];
function isBlankSilhouette(url) { return !url || SILHOUETTE.some((s) => String(url).toLowerCase().includes(s)); }

// Target's real profile photo. Sources, in order: getUserInfo thumb
// (already fetched for the name), usersData avatar, then the graph
// picture endpoint this command has always used. A grey default
// silhouette from any source is rejected, so the initial circle is
// drawn only when every source fails.
async function fetchAvatar(usersData, targetID, info, graphUrl) {
  const candidates = [];
  const u = info?.[targetID] || info;
  const thumb = u?.thumbSrcBig || u?.thumbSrc || u?.profilePictureUrl || u?.profilePicture?.uri;
  if (!isBlankSilhouette(thumb)) candidates.push(thumb);
  try {
    const url = usersData?.getAvatarUrl ? await withTimeout(usersData.getAvatarUrl(targetID), 6000) : null;
    if (!isBlankSilhouette(url) && !candidates.includes(url)) candidates.push(url);
  } catch {}
  if (graphUrl) candidates.push(graphUrl);

  for (const url of candidates) {
    const img = await loadImageFromUrl(url);
    if (img) return img;
  }
  return null;
}

async function loadImageFromUrl(url) {
  try {
    const resp = await axios.get(url, {
      responseType: "arraybuffer", timeout: 8000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    // Reject Facebook's grey default silhouette (it arrives via a
    // redirect), so fallbacks only show when every source fails.
    const finalUrl = resp.request?.res?.responseUrl || resp.config?.url || url;
    if (isBlankSilhouette(finalUrl)) return null;
    const type = String(resp.headers?.["content-type"] || "");
    if (type && !type.startsWith("image/")) return null;
    if (!resp.data || resp.data.byteLength < 1000) return null;
    return await withTimeout(loadImage(Buffer.from(resp.data)), 5000);
  } catch { return null; }
}

function pickUrl(value) {
  if (!value) return null;
  if (typeof value === "string") return /^https?:\/\//.test(value) ? value : null;
  return pickUrl(value.source || value.url || value.uri || value.src || value.href);
}

function pickText(value) {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, 300) : null;
}

function extractCoverUrl(obj) {
  if (!obj || typeof obj !== "object") return null;
  for (const key of ["cover", "coverPhoto", "cover_photo", "coverPicture", "coverUrl", "cover_url", "banner", "backgroundPhoto"]) {
    const url = pickUrl(obj[key]);
    if (url) return url;
  }
  return extractCoverUrl(obj.data);
}

function extractBio(obj) {
  if (!obj || typeof obj !== "object") return null;
  for (const key of ["about", "bio", "description", "intro", "profileBio"]) {
    const text = pickText(obj[key]);
    if (text) return text;
  }
  return extractBio(obj.data);
}

// The target's real cover photo + bio, if Facebook gives them (same
// pattern as -hack2). Sources: getUserInfo fields, usersData, then
// graph ?fields=cover,about with the token this command already
// carries for the avatar endpoint. Privacy often hides both — then
// coverImg/bio stay null, the cover falls back to the blurred profile
// photo and the Intro box stays empty. Never fake either.
async function fetchProfileExtras(usersData, targetID, info, graphToken) {
  const u = info?.[targetID] || info;
  let coverUrl = extractCoverUrl(u);
  let bio = extractBio(u);

  if (usersData && (!coverUrl || !bio)) {
    for (const method of ["getCoverUrl", "getCoverPhoto", "getCover"]) {
      if (coverUrl || typeof usersData[method] !== "function") continue;
      try { coverUrl = pickUrl(await withTimeout(usersData[method](targetID), 5000)); } catch {}
    }
    for (const method of ["getBio", "getAbout"]) {
      if (bio || typeof usersData[method] !== "function") continue;
      try { bio = pickText(await withTimeout(usersData[method](targetID), 5000)); } catch {}
    }
    if ((!coverUrl || !bio) && typeof usersData.get === "function") {
      try {
        const data = await withTimeout(usersData.get(targetID), 5000);
        coverUrl = coverUrl || extractCoverUrl(data);
        bio = bio || extractBio(data);
      } catch {}
    }
  }

  if (!coverUrl || !bio) {
    try {
      const url = `https://graph.facebook.com/${targetID}?fields=cover,about`
        + (graphToken ? `&access_token=${graphToken}` : "");
      const resp = await axios.get(url, { timeout: 8000, headers: { "User-Agent": "Mozilla/5.0" } });
      coverUrl = coverUrl || extractCoverUrl(resp.data);
      bio = bio || extractBio(resp.data);
    } catch {}
  }

  const coverImg = coverUrl ? await loadImageFromUrl(coverUrl) : null;
  return { coverImg, bio: bio || null };
}

function runFfmpeg(args, timeoutMs) {
  return new Promise((resolve) => {
    try {
      execFile("ffmpeg", args, { timeout: timeoutMs }, (err) => resolve(!err));
    } catch { resolve(false); }
  });
}

module.exports = {
  config: {
    name: "hack",
    version: "3.9",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    shortDescription: { en: "Prank hack video with profile picture" },
    longDescription: { en: "Creates a prank hacking video with the target's full Facebook profile (cover photo, profile photo, name, ID, bio)" },
    category: "FUN & SOCIAL",
    guide: { en: "{pn} @mention/reply/uid - Generate prank hack video" }
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    const { messageID, senderID, mentions, messageReply } = event;

    // Target: reply > mention > uid argument > sender. Name, avatar and
    // the ID shown in the video all belong to this same target.
    let targetID;
    if (messageReply?.senderID) {
      targetID = messageReply.senderID;
    } else if (Object.keys(mentions || {}).length > 0) {
      targetID = Object.keys(mentions)[0];
    } else if (args.length > 0 && !isNaN(args[0])) {
      targetID = args[0];
    } else {
      targetID = senderID;
    }
    targetID = String(targetID);

    const owners = (global.GoatBot?.config?.adminBot || []).map(String);
    if (owners.includes(targetID) && !owners.includes(String(senderID))) {
      return message.reply("😤 আমার boss-কে hack করা যাবে না!");
    }

    const tmpDir = path.join(__dirname, "tmp");
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const tmpFiles = [];
    const cleanup = () => tmpFiles.forEach((f) => { try { fs.unlinkSync(f); } catch {} });

    try {
      api.setMessageReaction("⏳", messageID, () => {}, true);

      const info = await withTimeout(api.getUserInfo(targetID), 6000);
      let name = info?.[targetID]?.name || info?.name || null;
      if (!name && mentions?.[targetID]) name = String(mentions[targetID]).replace(/^@/, "");
      if (!name && usersData?.getName) name = await withTimeout(usersData.getName(targetID), 5000, null);
      name = name || "Unknown";

      // Avatar: real profile photo first (thumb/usersData), graph last.
      const avatarUrl = `https://graph.facebook.com/${targetID}/picture?width=512&height=512&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5662`;
      // Full profile like -hack2: real cover photo + bio if Facebook
      // gives them (privacy may hide both; then blurred profile photo
      // cover and an empty Intro box). Fetched alongside the avatar.
      const graphToken = (avatarUrl.match(/access_token=([^&]+)/) || [])[1] || null;
      const [avatarImg, extras] = await Promise.all([
        fetchAvatar(usersData, targetID, info, avatarUrl),
        fetchProfileExtras(usersData, targetID, info, graphToken)
      ]);

      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
      const mainPng = path.join(tmpDir, `hack_main_${stamp}.png`);
      const popupPng = path.join(tmpDir, `hack_popup_${stamp}.png`);
      const codePng = path.join(tmpDir, `hack_code_${stamp}.png`);
      tmpFiles.push(mainPng, popupPng, codePng);
      fs.writeFileSync(mainPng, makeOverlayPng((ctx) => drawMainOverlay(ctx, name, targetID, avatarImg, extras), W, H));
      fs.writeFileSync(popupPng, makeOverlayPng((ctx) => drawPopupOverlay(ctx, name), W, H));
      fs.writeFileSync(codePng, makeOverlayPng((ctx) => drawCodeOverlay(ctx, name, targetID), CODE_W, CODE_H + CODE_PERIOD));

      const body = `💻 ${name} has been hacked!`;
      const templateVideo = path.join(__dirname, "assets", "video", "hack-template.mp4");
      const outVideo = path.join(tmpDir, `hack_${stamp}.mp4`);
      tmpFiles.push(outVideo);

      let sent = false;
      if (fs.existsSync(templateVideo)) {
        const filter = [
          `[3:v]crop=${CODE_W}:${CODE_H}:0:0,scroll=vertical=-0.008[code]`,
          `[0:v][code]overlay=${CODE_X}:${CODE_Y}[base]`,
          `[base][1:v]overlay=0:0[mid]`,
          `[mid][2:v]overlay=0:0:enable='gte(t,${POPUP_AT})'[out]`
        ].join(";");
        const ok = await runFfmpeg([
          "-y", "-i", templateVideo, "-i", mainPng, "-i", popupPng,
          "-loop", "1", "-framerate", "25", "-t", "4.2", "-i", codePng,
          "-filter_complex", filter, "-map", "[out]", "-an",
          "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "veryfast",
          "-movflags", "+faststart", "-t", "4.2", outVideo
        ], 60000);
        if (ok && fs.existsSync(outVideo) && fs.statSync(outVideo).size > 10000) {
          api.setMessageReaction("✅", messageID, () => {}, true);
          message.reply({ body, attachment: fs.createReadStream(outVideo) }, cleanup);
          sent = true;
        }
      }

      if (!sent) {
        // ffmpeg missing/failed: same overlays on the template's last
        // frame as a static image, so the bot never stays silent.
        const templateImg = await withTimeout(
          loadImage(path.join(__dirname, "assets", "image", "hack-template.jpg")), 5000);
        if (!templateImg) throw new Error("hack template missing");
        const canvas = createCanvas(W, H);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(templateImg, 0, 0, W, H);
        const codeCanvas = createCanvas(CODE_W, CODE_H + CODE_PERIOD);
        drawCodeOverlay(codeCanvas.getContext("2d"), name, targetID);
        ctx.drawImage(codeCanvas, 0, 0, CODE_W, CODE_H, CODE_X, CODE_Y, CODE_W, CODE_H);
        drawMainOverlay(ctx, name, targetID, avatarImg, extras);
        drawPopupOverlay(ctx, name);
        const outPng = path.join(tmpDir, `hack_${stamp}.png`);
        tmpFiles.push(outPng);
        fs.writeFileSync(outPng, canvas.toBuffer("image/png"));
        api.setMessageReaction("✅", messageID, () => {}, true);
        message.reply({ body, attachment: fs.createReadStream(outPng) }, cleanup);
      }
    } catch (err) {
      console.error("Hack command error:", err);
      cleanup();
      try { api.setMessageReaction("❌", messageID, () => {}, true); } catch {}
      return message.reply("❌ Failed to generate hacking video.");
    }
  }
};
