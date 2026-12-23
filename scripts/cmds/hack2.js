const { loadImage, createCanvas } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");

// Never let a slow API / ffmpeg call hang the command forever (bot
// reacted but never replied). Every external await is timed.
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((res) => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

// User video template (assets/video/hack2-template.mp4, 720x440, 14.3s):
// Kali Linux hacker screen with the dragon logo in the middle and the
// text "Hacker.Larki" centred below it (x 288-462, y 327-344). Like
// -hack, the mention/reply target's FULL Facebook profile is shown: a
// white profile card in the centre (their real cover photo if Facebook
// gives it, otherwise their profile photo blurred as the cover, round
// profile photo, name, "ID: <uid>", their real bio if available,
// Add Friend / Message buttons, Posts/About/Friends/Photos row). The
// card covers the old
// "Hacker.Larki" text and stays on screen the whole video; the hacker
// background stays visible around it. Photo, name and ID are all the
// same target's.
const W = 720, H = 440;
const DURATION = 14.3;
const CARD = { x: 180, y: 48, w: 360, h: 344, r: 16 };
const COVER_H = 96;
const AVATAR = { cx: CARD.x + CARD.w / 2, cy: CARD.y + COVER_H, r: 44 };

function fitFont(ctx, text, maxWidth, baseSize, weight, family) {
  let size = baseSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > 8 && ctx.measureText(text).width > maxWidth) {
    size -= 0.5;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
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

// Draw img cover-fit into a rect (centre crop), optionally blurred by
// shrinking it to a tiny offscreen canvas and scaling back up.
function drawCoverFit(ctx, img, x, y, w, h, blur) {
  let src = img, sw = img.width, sh = img.height;
  if (blur) {
    try {
      const tiny = createCanvas(36, 12);
      const tctx = tiny.getContext("2d");
      const ts = Math.max(36 / sw, 12 / sh);
      tctx.drawImage(img, (36 - sw * ts) / 2, (12 - sh * ts) / 2, sw * ts, sh * ts);
      src = tiny; sw = 36; sh = 12;
    } catch { /* fall through with the sharp image */ }
  }
  const s = Math.max(w / sw, h / sh);
  ctx.drawImage(src, x + (w - sw * s) / 2, y + (h - sh * s) / 2, sw * s, sh * s);
}

function drawCover(ctx, coverImg, avatarImg) {
  ctx.save();
  // Clip to the card's rounded top corners.
  ctx.beginPath();
  ctx.moveTo(CARD.x, CARD.y + COVER_H);
  ctx.lineTo(CARD.x, CARD.y + CARD.r);
  ctx.arcTo(CARD.x, CARD.y, CARD.x + CARD.r, CARD.y, CARD.r);
  ctx.lineTo(CARD.x + CARD.w - CARD.r, CARD.y);
  ctx.arcTo(CARD.x + CARD.w, CARD.y, CARD.x + CARD.w, CARD.y + CARD.r, CARD.r);
  ctx.lineTo(CARD.x + CARD.w, CARD.y + COVER_H);
  ctx.closePath();
  ctx.clip();
  if (coverImg) {
    // The target's real cover photo, sharp.
    drawCoverFit(ctx, coverImg, CARD.x, CARD.y, CARD.w, COVER_H, false);
    ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
    ctx.fillRect(CARD.x, CARD.y, CARD.w, COVER_H);
  } else if (avatarImg) {
    // Facebook did not give a cover photo (privacy / unavailable), so
    // the profile photo itself, enlarged and blurred, becomes the cover.
    drawCoverFit(ctx, avatarImg, CARD.x, CARD.y, CARD.w, COVER_H, true);
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.fillRect(CARD.x, CARD.y, CARD.w, COVER_H);
  } else {
    const grad = ctx.createLinearGradient(CARD.x, CARD.y, CARD.x + CARD.w, CARD.y + COVER_H);
    grad.addColorStop(0, "#1877f2");
    grad.addColorStop(1, "#0a3d91");
    ctx.fillStyle = grad;
    ctx.fillRect(CARD.x, CARD.y, CARD.w, COVER_H);
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 4;
  ctx.fillText("facebook", CARD.x + 14, CARD.y + 18);
  ctx.restore();
}

function drawAvatar(ctx, img, name) {
  const { cx, cy, r } = AVATAR;
  // White ring, like Facebook's profile photo overlapping the cover.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
  ctx.clip();
  if (img) {
    drawCoverFit(ctx, img, cx - r, cy - r, r * 2, r * 2, false);
  } else {
    // Avatar failed to load: initial circle, card still shows name + ID.
    ctx.fillStyle = "#1877f2"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(r * 0.95)}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText((name || "?").trim().charAt(0).toUpperCase() || "?", cx, cy + 2);
  }
  ctx.restore();
}

function drawButton(ctx, x, y, w, h, label, bg, fg) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = bg; ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

// Wrap the bio to at most 2 lines, ellipsising whatever does not fit.
// ctx.font must already be set. Returns [] when there is no bio.
function wrapBio(ctx, text, maxWidth) {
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
    if (lines.length === 2) break;
  }
  if (lines.length < 2 && line) lines.push(line);
  // Ellipsis when text was cut or a single line still overflows.
  const joined = lines.join(" ");
  if (joined.length < clean.length || lines.some((l) => ctx.measureText(l).width > maxWidth)) {
    let last = lines[lines.length - 1] || "";
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1).trimEnd();
    lines[lines.length - 1] = `${last}…`;
  }
  return lines.slice(0, 2);
}

function drawOverlay(ctx, uid, avatarImg, name, extras = {}) {
  const cx = CARD.x + CARD.w / 2;

  // Card with a soft shadow so it lifts off the dark hacker screen.
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  drawCover(ctx, extras.coverImg || null, avatarImg);
  drawAvatar(ctx, avatarImg, name);

  // Name + ID under the photo.
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitFont(ctx, name, CARD.w - 36, 27, "bold", "Arial, sans-serif");
  ctx.fillStyle = "#050505";
  ctx.fillText(name, cx, CARD.y + COVER_H + 66);
  const idText = `ID: ${uid}`;
  const idY = CARD.y + COVER_H + 89;
  fitFont(ctx, idText, CARD.w - 36, 15, "normal", "Arial, sans-serif");
  ctx.fillStyle = "#65676b";
  ctx.fillText(idText, cx, idY);

  // Real bio/about under the ID, small grey, max 2 lines. No bio from
  // Facebook means this space simply stays empty — never a fake bio.
  ctx.font = "normal 14px Arial, sans-serif";
  const bioLines = wrapBio(ctx, extras.bio, CARD.w - 48);
  ctx.fillStyle = "#4b4f56";
  bioLines.forEach((line, i) => ctx.fillText(line, cx, idY + 21 + i * 18));

  // Add Friend / Message buttons (shift down when a bio is shown).
  const btnY = bioLines.length
    ? idY + 21 + (bioLines.length - 1) * 18 + 16
    : CARD.y + COVER_H + 128;
  const btnH = 36, btnW = 150, gap = 12;
  drawButton(ctx, cx - btnW - gap / 2, btnY, btnW, btnH, "Add Friend", "#1877f2", "#ffffff");
  drawButton(ctx, cx + gap / 2, btnY, btnW, btnH, "Message", "#e4e6eb", "#050505");

  // Divider + profile tabs row, Posts active like -hack's window.
  const divY = btnY + btnH + 14;
  ctx.fillStyle = "#ced0d4";
  ctx.fillRect(CARD.x + 18, divY, CARD.w - 36, 1);
  const tabs = ["Posts", "About", "Friends", "Photos"];
  ctx.font = "bold 15px Arial, sans-serif";
  const widths = tabs.map((t) => ctx.measureText(t).width);
  const tabGap = 34;
  let tx = cx - (widths.reduce((a, b) => a + b, 0) + tabGap * (tabs.length - 1)) / 2;
  ctx.textAlign = "left";
  tabs.forEach((t, i) => {
    ctx.fillStyle = i === 0 ? "#1877f2" : "#65676b";
    ctx.fillText(t, tx, divY + 22);
    if (i === 0) ctx.fillRect(tx, divY + 36, widths[i], 3);
    tx += widths[i] + tabGap;
  });
}

function makeOverlayPng(uid, avatarImg, name, extras) {
  const canvas = createCanvas(W, H);
  drawOverlay(canvas.getContext("2d"), uid, avatarImg, name, extras);
  return canvas.toBuffer("image/png");
}

const SILHOUETTE = ["143086968-2856368904622192", "silhouette", "default_profile", "profile_pic_default"];
function isBlankSilhouette(url) { return !url || SILHOUETTE.some((s) => String(url).toLowerCase().includes(s)); }

// Target's real profile photo. Sources, in order: getUserInfo thumb
// (already fetched for the name), usersData avatar, then the same
// graph.facebook.com picture endpoint hack.js uses. Any failure just
// means the initial circle is drawn instead.
async function fetchAvatar(api, usersData, targetID, info) {
  const candidates = [];
  const u = info?.[targetID] || info;
  const thumb = u?.thumbSrcBig || u?.thumbSrc || u?.profilePictureUrl || u?.profilePicture?.uri;
  if (!isBlankSilhouette(thumb)) candidates.push(thumb);
  try {
    const url = usersData?.getAvatarUrl ? await withTimeout(usersData.getAvatarUrl(targetID), 6000) : null;
    if (!isBlankSilhouette(url) && !candidates.includes(url)) candidates.push(url);
  } catch {}
  candidates.push(`https://graph.facebook.com/${targetID}/picture?width=512&height=512`);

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
    // redirect), so the initial circle shows only if all sources fail.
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

// Reuse the graph token hack.js already carries, read at runtime so it
// is not copied into another file. Never logged.
let cachedGraphToken;
function graphToken() {
  if (cachedGraphToken !== undefined) return cachedGraphToken;
  try {
    const src = fs.readFileSync(path.join(__dirname, "hack.js"), "utf8");
    const match = src.match(/access_token=([^`'"&\s]+)/);
    cachedGraphToken = match ? match[1] : null;
  } catch { cachedGraphToken = null; }
  return cachedGraphToken;
}

// The target's real cover photo + bio, if Facebook gives them. Sources:
// getUserInfo fields, usersData, then graph ?fields=cover,about. Privacy
// often hides both — then coverImg/bio stay null and the card falls back
// to the blurred profile photo cover with no bio line. Never fake either.
async function fetchProfileExtras(usersData, targetID, info) {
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
      const token = graphToken();
      const url = `https://graph.facebook.com/${targetID}?fields=cover,about`
        + (token ? `&access_token=${token}` : "");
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
    name: "hack2",
    version: "1.4",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    shortDescription: { en: "Prank Kali hack video with the target's full Facebook profile" },
    longDescription: { en: "Creates a prank Kali Linux hacking video with the target's full Facebook profile card (cover photo, profile photo, name, ID, bio) in the middle" },
    category: "FUN & SOCIAL",
    guide: { en: "{pn} @mention/reply/uid - Generate prank hack video with their full profile" }
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    const { messageID, senderID, mentions, messageReply } = event;

    // Target: reply > mention > uid argument > sender. The ID shown in
    // the video is this target's real Facebook UID, never the sender's
    // (unless the sender is the target).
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

      // Name goes on the profile card (and in the body / the initial
      // circle if the avatar fails); photo, name and ID are all the
      // same target's.
      const info = await withTimeout(api.getUserInfo(targetID), 6000);
      let name = info?.[targetID]?.name || info?.name || null;
      if (!name && mentions?.[targetID]) name = String(mentions[targetID]).replace(/^@/, "");
      if (!name && usersData?.getName) name = await withTimeout(usersData.getName(targetID), 5000, null);
      name = name || "Unknown";

      // Real cover photo + bio if Facebook gives them (privacy may hide
      // both; the card then uses the blurred profile photo as cover and
      // shows no bio). Fetched alongside the avatar, all timed.
      const [avatarImg, extras] = await Promise.all([
        fetchAvatar(api, usersData, targetID, info),
        fetchProfileExtras(usersData, targetID, info)
      ]);

      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
      const overlayPng = path.join(tmpDir, `hack2_overlay_${stamp}.png`);
      tmpFiles.push(overlayPng);
      fs.writeFileSync(overlayPng, makeOverlayPng(targetID, avatarImg, name, extras));

      const body = `💻 ${name} has been hacked!`;
      const templateVideo = path.join(__dirname, "assets", "video", "hack2-template.mp4");
      const outVideo = path.join(tmpDir, `hack2_${stamp}.mp4`);
      tmpFiles.push(outVideo);

      let sent = false;
      if (fs.existsSync(templateVideo)) {
        const ok = await runFfmpeg([
          "-y", "-i", templateVideo, "-i", overlayPng,
          "-filter_complex", "[0:v][1:v]overlay=0:0[out]",
          "-map", "[out]", "-map", "0:a?",
          "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "veryfast",
          "-c:a", "copy", "-movflags", "+faststart", "-t", String(DURATION), outVideo
        ], 90000);
        if (ok && fs.existsSync(outVideo) && fs.statSync(outVideo).size > 10000) {
          api.setMessageReaction("✅", messageID, () => {}, true);
          message.reply({ body, attachment: fs.createReadStream(outVideo) }, cleanup);
          sent = true;
        }
      }

      if (!sent) {
        // ffmpeg missing/failed: same full profile card overlay on a
        // template frame as a static image, so the bot never stays silent.
        const templateImg = await withTimeout(
          loadImage(path.join(__dirname, "assets", "image", "hack2-template.jpg")), 5000);
        if (!templateImg) throw new Error("hack2 template missing");
        const canvas = createCanvas(W, H);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(templateImg, 0, 0, W, H);
        drawOverlay(ctx, targetID, avatarImg, name, extras);
        const outPng = path.join(tmpDir, `hack2_${stamp}.png`);
        tmpFiles.push(outPng);
        fs.writeFileSync(outPng, canvas.toBuffer("image/png"));
        api.setMessageReaction("✅", messageID, () => {}, true);
        message.reply({ body, attachment: fs.createReadStream(outPng) }, cleanup);
      }
    } catch (err) {
      console.error("Hack2 command error:", err);
      cleanup();
      try { api.setMessageReaction("❌", messageID, () => {}, true); } catch {}
      return message.reply("❌ Failed to generate hacking video.");
    }
  }
};
