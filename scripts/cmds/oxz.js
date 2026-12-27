
const { createCanvas, loadImage } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

// Never let a slow Facebook CDN / API call hang the command forever
// (bot reacted but never replied). Every external await is timed.
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((res) => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

const SILHOUETTE = ["143086968-2856368904622192", "silhouette", "default_profile", "profile_pic_default"];
function isBlankSilhouette(url) { return !url || SILHOUETTE.some((s) => String(url).toLowerCase().includes(s)); }

async function realAvatar(api, usersData, id, threadUser) {
  // 1) thread member info already carries the real thumb
  const tUrl = threadUser?.thumbSrc || threadUser?.thumbSrcBig || threadUser?.profilePictureUrl;
  if (!isBlankSilhouette(tUrl)) return tUrl;
  // 2) api.getUserInfo thumbSrc (same method as fixed slap.js)
  try {
    const info = await withTimeout(api.getUserInfo(id), 6000);
    const u = info?.[id] || info;
    const url = u?.thumbSrc || u?.thumbSrcBig || u?.profilePictureUrl || u?.profilePicture?.uri;
    if (!isBlankSilhouette(url)) return url;
  } catch {}
  // 3) usersData avatar, excluding the blank silhouette
  try {
    const url = await withTimeout(usersData.getAvatarUrl(id), 6000);
    if (!isBlankSilhouette(url)) return url;
  } catch {}
  return null;
}

async function loadAvatar(api, usersData, id, threadUser) {
  const url = await realAvatar(api, usersData, id, threadUser);
  if (!url) return null;
  try {
    const { data } = await axios.get(url, { responseType: "arraybuffer", timeout: 8000, headers: { "User-Agent": "Mozilla/5.0" } });
    return await withTimeout(loadImage(Buffer.from(data)), 5000);
  } catch { return null; }
}


function fitName(ctx, name, maxWidth, fontSize) {
  let text = String(name || "User");
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  while (text.length > 3 && ctx.measureText(text).width > maxWidth) text = text.slice(0, -2).trim();
  if (text !== String(name || "User")) text += "…";
  return text;
}

// ---- User template (assets/image/pair-template.jpg, 736x920), canvas 1080x1350 ----
// Circles on the bodies, name below each circle. No top box, no percentage.
function drawCircleAvatar(ctx, img, name, cx, cy, r) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) {
    const sc = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * sc) / 2, cy - (img.height * sc) / 2, img.width * sc, img.height * sc);
  } else {
    const colors = ["#e91e63", "#9c27b0", "#3f51b5", "#009688", "#ff5722", "#795548"];
    let hash = 0; for (const c of String(name || "?")) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    ctx.fillStyle = colors[hash % colors.length];
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(r * 0.95)}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(((name || "?").trim().charAt(0) || "?").toUpperCase(), cx, cy + 3);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.strokeStyle = "#ff2e63"; ctx.lineWidth = 5; ctx.stroke();
}


// Boy always on the boy side, girl on the girl side (when gender is known
// from the thread/profile). Unknown or same gender: keep sender/target order.
function orderByGender(user1, user2, firstGender) {
  const g = (u) => {
    const v = String(u?.gender ?? "").trim().toUpperCase();
    if (v === "MALE" || v === "M" || v === "2") return "MALE";
    if (v === "FEMALE" || v === "F" || v === "1") return "FEMALE";
    return "";
  };
  const g1 = g(user1), g2 = g(user2);
  const pair = [g1, g2].sort().join("/");
  if (pair !== "FEMALE/MALE") return [user1, user2];
  return g1 === firstGender ? [user1, user2] : [user2, user1];
}

async function resolveUser(api, usersData, event, id, fallbackName) {
  let threadUser = null;
  try {
    const threadData = await withTimeout(api.getThreadInfo(event.threadID), 10000, { userInfo: [] }) || { userInfo: [] };
    threadUser = (threadData.userInfo || []).find((u) => String(u.id) === String(id)) || null;
  } catch {}
  const name = threadUser?.name || fallbackName || await withTimeout(usersData.getName(id), 5000, null) || "User";
  let gender = threadUser?.gender || null;
  if (!gender) {
    try {
      const info = await withTimeout(api.getUserInfo(id), 6000);
      gender = (info?.[id] || info)?.gender || null;
    } catch {}
  }
  return { id, name: String(name).replace(/^@/, ""), thumbSrc: threadUser?.thumbSrc, gender };
}


// -oxz templates rotate 1,2,3,4,5,6,7,8,9,1... one by one.
// leftGender = gender of the character on the left of that picture.
const TEMPLATES = [
  // left/right = circle centre on that character's body (x,y as fraction of W,H; r as fraction of W)
  { file: "oxz1-template.jpg", leftGender: "MALE",   left: { x: 0.20, y: 0.57, r: 0.095 }, right: { x: 0.62, y: 0.62, r: 0.095 } }, // boy left, girl right
  { file: "oxz2-template.jpg", leftGender: "FEMALE", plainName: true, left: { x: 0.270, y: 0.548, r: 0.105 }, right: { x: 0.830, y: 0.613, r: 0.105 } }, // exact user screenshot placement
  { file: "oxz3-template.jpg", leftGender: "MALE",   left: { x: 0.20, y: 0.48, r: 0.095 }, right: { x: 0.62, y: 0.52, r: 0.095 } }, // boy left, girl right
  { file: "oxz4-template.jpg", leftGender: "MALE",   plainName: true, left: { x: 0.127, y: 0.524, r: 0.105 }, right: { x: 0.486, y: 0.722, r: 0.105 } }, // boy left, girl centre - exact user screenshot placement
  { file: "oxz5-template.jpg", leftGender: "MALE",   plainName: true, left: { x: 0.154, y: 0.224, r: 0.105 }, right: { x: 0.641, y: 0.477, r: 0.105 } }, // boy left, girl centre - exact user screenshot placement
  { file: "oxz6-template.jpg", leftGender: "MALE",   plainName: true, left: { x: 0.184, y: 0.638, r: 0.104 }, right: { x: 0.696, y: 0.851, r: 0.104 } }, // boy left, girl right - exact user screenshot placement
  { file: "oxz7-template.jpg", leftGender: "FEMALE", plainName: true, left: { x: 0.364, y: 0.384, r: 0.082 }, right: { x: 0.533, y: 0.384, r: 0.082 } }, // girl left, boy right - exact user screenshot placement
  { file: "oxz8-template.jpg", leftGender: "FEMALE", plainName: true, left: { x: 0.431, y: 0.303, r: 0.087 }, right: { x: 0.564, y: 0.445, r: 0.087 } }, // girl upper-left, boy lower-right - exact user screenshot placement
  { file: "oxz9-template.jpg", leftGender: "FEMALE", plainName: true, left: { x: 0.334, y: 0.100, r: 0.080 }, right: { x: 0.623, y: 0.487, r: 0.104 } }  // girl upper-left, boy centre-right - exact user screenshot placement
];
const COUNTER_FILE = path.join(__dirname, "cache", "oxz-counter.json");
function nextTemplateIndex() {
  let n = 0;
  try { n = JSON.parse(fs.readFileSync(COUNTER_FILE, "utf8")).next || 0; } catch {}
  const idx = ((n % TEMPLATES.length) + TEMPLATES.length) % TEMPLATES.length;
  try { fs.ensureDirSync(path.dirname(COUNTER_FILE)); fs.writeFileSync(COUNTER_FILE, JSON.stringify({ next: idx + 1 })); } catch {}
  return idx;
}

// Circle on the body, name pill right below it (user sample design).
function drawBodyCircle(ctx, W, H, spot, side, plainName) {
  const cx = spot.x * W, cy = spot.y * H, r = spot.r * W;
  drawCircleAvatar(ctx, side.img, side.user.name, cx, cy, r);
  if (plainName) {
    const fontSize = Math.round(W * 0.040);
    const text = fitName(ctx, side.user.name, r * 2.4, fontSize);
    ctx.save();
    ctx.font = `bold ${fontSize}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.fillStyle = "#ffffff";
    const tw = ctx.measureText(text).width;
    const tx = Math.min(Math.max(cx, tw / 2 + 6), W - tw / 2 - 6);
    ctx.fillText(text, tx, cy + r + Math.round(W * 0.006));
    ctx.restore();
    return;
  }
  const fontSize = Math.max(30, Math.round(r * 0.34));
  const text = fitName(ctx, side.user.name, r * 2.7, fontSize);
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 36, ph = fontSize + 24;
  const px = Math.min(Math.max(cx - pw / 2, 10), W - pw - 10);
  const py = Math.min(cy + r + 16, H - ph - 10);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, ph / 2); else ctx.rect(px, py, pw, ph);
  ctx.fillStyle = "rgba(18,18,24,0.72)"; ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, px + pw / 2, py + ph / 2 + 1);
}

async function renderOxz(template, left, right, tpl) {
  const W = 1080;
  const H = template ? Math.round(W * template.height / template.width) : 1350;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  if (template) ctx.drawImage(template, 0, 0, W, H);
  else { ctx.fillStyle = "#1c1c22"; ctx.fillRect(0, 0, W, H); }
  const spots = tpl || TEMPLATES[1];
  drawBodyCircle(ctx, W, H, spots.left, left, spots.plainName);
  drawBodyCircle(ctx, W, H, spots.right, right, spots.plainName);
  return canvas.toBuffer("image/png");
}

module.exports = {
  config: {
    name: "oxz",
    aliases: ["oxz1", "oxz2", "oxz3", "oxz4", "oxz5", "oxz6", "oxz7", "oxz8", "oxz9"],
    version: "2.0",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    personalAccess: true,
    longDescription: "{p}oxz @mention someone (or reply) - couple picture, 9 designs rotate 1,2,3,4,5,6,7,8,9",
    category: "funny",
    guide: "{p}oxz @mention / reply করে দাও 💞",
    usePrefix: true,
    premium: false,
    notes: "Excited OVI"
  },
  onStart: async function ({ api, message, event, usersData }) {
    const dAuth = Buffer.from("RXhjaXRlZCBPVkk=", "base64").toString("utf8");
    if (module.exports.config.author !== dAuth) return message.reply("⚠️ Command author mismatch.");
        const one = event.senderID;
    const ownerIds = (global.GoatBot?.config?.adminBot || []).map(String);
    if (!ownerIds.includes(String(one)) && !event.__personalAccessGranted) return message.reply("😤 এটা শুধু আমার boss ব্যবহার করতে পারবে!");
    const mention = Object.keys(event.mentions || {});
    let two;
    if (mention.length > 0) two = mention[0];
    else if (event.messageReply?.senderID) two = event.messageReply.senderID;
    else return message.reply("কাউকে mention বা reply করে -oxz দাও 💞");
    const owners = (global.GoatBot?.config?.adminBot || []).map(String);
    if (owners.includes(String(two)) && !owners.includes(String(one))) return message.reply("😤 আমার boss-এর সঙ্গে হবে না!");
    fs.ensureDirSync(`${__dirname}/tmp`);
    const outputPath = `${__dirname}/tmp/oxz_${Date.now()}.png`;
    try {
      const [user1, user2] = await Promise.all([
        resolveUser(api, usersData, event, one),
        resolveUser(api, usersData, event, two, event.mentions?.[two])
      ]);
      const picked = String(event.body || "").trim().match(/^-oxz([1-9])\b/i);
      const tpl = picked ? TEMPLATES[Number(picked[1]) - 1] : TEMPLATES[nextTemplateIndex()];
      const [leftUser, rightUser] = orderByGender(user1, user2, tpl.leftGender);
      const [leftImg, rightImg] = await Promise.all([
        loadAvatar(api, usersData, leftUser.id, leftUser),
        loadAvatar(api, usersData, rightUser.id, rightUser)
      ]);
      let template = null;
      try { template = await withTimeout(loadImage(path.join(__dirname, "assets", "image", tpl.file)), 5000); } catch {}
      fs.writeFileSync(outputPath, await renderOxz(template, { img: leftImg, user: leftUser }, { img: rightImg, user: rightUser }, tpl));
      return message.reply(
        { body: `💞 ${user1.name} ❤️ ${user2.name}`, attachment: fs.createReadStream(outputPath) },
        () => { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); }
      );
    } catch (error) {
      console.error(error);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      return message.reply("💞 ছবিটা বানানো গেল না, আবার try করো।");
    }
  },
  _renderOxz: renderOxz,
  _templates: TEMPLATES
};
