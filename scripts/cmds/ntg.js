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
  const tUrl = threadUser?.thumbSrc || threadUser?.thumbSrcBig || threadUser?.profilePictureUrl;
  if (!isBlankSilhouette(tUrl)) return tUrl;
  try {
    const info = await withTimeout(api.getUserInfo(id), 6000);
    const u = info?.[id] || info;
    const url = u?.thumbSrc || u?.thumbSrcBig || u?.profilePictureUrl || u?.profilePicture?.uri;
    if (!isBlankSilhouette(url)) return url;
  } catch {}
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

// Circular profile pic where the green circle was marked on the template.
function drawCircleAvatar(ctx, img, name, cx, cy, r, ringColor) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) {
    const s = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s);
  } else {
    const colors = ["#e91e63", "#9c27b0", "#3f51b5", "#009688", "#ff5722", "#795548"];
    let hash = 0; for (const c of String(name || "?")) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    ctx.fillStyle = colors[hash % colors.length];
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(r * 0.95)}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(((name || "?").trim().charAt(0) || "?").toUpperCase(), cx, cy + 4);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.strokeStyle = ringColor; ctx.lineWidth = 6; ctx.stroke();
}

// Name pill at the marked "Name" position below each circle.
function drawNamePill(ctx, name, cx, cy) {
  const label = fitName(ctx, name, 280, 40);
  ctx.font = "bold 40px Arial, sans-serif";
  const tw = ctx.measureText(label).width;
  const pw = tw + 44, ph = 58, px = cx - pw / 2, py = cy - ph / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.30)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 29); else ctx.rect(px, py, pw, ph);
  ctx.fillStyle = "rgba(20,20,25,0.82)"; ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy + 2);
}

// Template is 1080x600 with the green scribbles / "Name" text cleaned out
// (assets/image/ntg-template.jpg). Canvas is 1440x800 (template x 4/3), so
// marked positions scale by 4/3: left circle (253,437) r110, right circle
// (813,455) r110, left name (216,550), right name (826,568).
async function renderNtg(template, avatar1, name1, avatar2, name2) {
  const W = 1440, H = 800;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  if (template) {
    ctx.drawImage(template, 0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#2b2b30"); g.addColorStop(0.5, "#2b2b30");
    g.addColorStop(0.5, "#3d5a2a"); g.addColorStop(1, "#3d5a2a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const r = 100;
  drawCircleAvatar(ctx, avatar1, name1, 337, 583, r, "#ff2e63");
  drawCircleAvatar(ctx, avatar2, name2, 1084, 607, r, "#ff2e63");
  drawNamePill(ctx, name1, 288, 733);
  drawNamePill(ctx, name2, 1101, 757);
  return canvas.toBuffer("image/png");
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

module.exports = {
  config: {
    name: "ntg",
    version: "1.3",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    personalAccess: true,
    longDescription: "{p}ntg @mention someone (or reply to their message) for a couple picture 💞",
    category: "funny",
    guide: "{p}ntg @mention / reply করে কারো ছবি বসাও 💞",
    usePrefix: true,
    premium: false,
    notes: "Excited OVI"
  },

  onStart: async function ({ api, message, event, usersData }) {
    const config = module.exports.config;
    const dAuth = Buffer.from("RXhjaXRlZCBPVkk=", "base64").toString("utf8");
    if (config.author !== dAuth) {
      return message.reply("⚠️ Command author mismatch. Please restore original author name to use this command.");
    }

        const one = event.senderID;
    const ownerIds = (global.GoatBot?.config?.adminBot || []).map(String);
    if (!ownerIds.includes(String(one)) && !event.__personalAccessGranted) return message.reply("😤 এটা শুধু আমার boss ব্যবহার করতে পারবে!");
    const mention = Object.keys(event.mentions || {});
    let two;
    if (mention.length > 0) two = mention[0];
    else if (event.messageReply?.senderID) two = event.messageReply.senderID;
    else return message.reply("কাউকে mention বা reply করে -ntg দাও 💞");

    const owners = (global.GoatBot?.config?.adminBot || []).map(String);
    if (owners.includes(String(two)) && !owners.includes(String(one))) return message.reply("😤 আমার boss-এর ছবি বসানো যাবে না!");

    fs.ensureDirSync(`${__dirname}/tmp`);
    const outputPath = `${__dirname}/tmp/ntg_${Date.now()}.png`;
    try {
      const [user1, user2] = await Promise.all([
        resolveUser(api, usersData, event, one),
        resolveUser(api, usersData, event, two, event.mentions?.[two])
      ]);
      const [imgUser1, imgUser2] = orderByGender(user1, user2, "MALE"); // ntg: boy left, girl right
      const [avatar1, avatar2] = await Promise.all([
        loadAvatar(api, usersData, imgUser1.id, imgUser1),
        loadAvatar(api, usersData, imgUser2.id, imgUser2)
      ]);
      let template = null;
      try { template = await withTimeout(loadImage(path.join(__dirname, "assets", "image", "ntg-template.jpg")), 5000); } catch {}
      fs.writeFileSync(outputPath, await renderNtg(template, avatar1, imgUser1.name, avatar2, imgUser2.name));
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

  // exposed for local sample rendering / tests
  _renderNtg: renderNtg
};
