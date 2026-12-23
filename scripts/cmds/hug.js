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

// Circular profile pic with name pill below the circle (same style as kiss).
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
  const label = fitName(ctx, name, r * 2.5, 38);
  ctx.font = "bold 38px Arial, sans-serif";
  const tw = ctx.measureText(label).width;
  const pw = tw + 44, ph = 58, px = cx - pw / 2, py = cy + r + 18;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.30)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 29); else ctx.rect(px, py, pw, ph);
  ctx.fillStyle = "rgba(20,20,25,0.82)"; ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, cx, py + ph / 2 + 2);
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
    name: "hug",
    version: "1.4",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    longDescription: "{p}hug @mention someone you want to hug that person 🫂",
    category: "funny",
    guide: "{p}hug and mention someone you want to hug 🥴",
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
    const mention = Object.keys(event.mentions || {});
    let two;
    if (mention.length > 0) two = mention[0];
    else if (event.messageReply?.senderID) two = event.messageReply.senderID;
    else return message.reply("কাউকে mention বা reply করে hug দাও 🫂");

    const owners = (global.GoatBot?.config?.adminBot || []).map(String);
    if (owners.includes(String(two)) && !owners.includes(String(one))) return message.reply("😤 আমার boss-কে hug দেওয়া যাবে না!");

    fs.ensureDirSync(`${__dirname}/tmp`);
    const outputPath = `${__dirname}/tmp/hug_${Date.now()}.png`;
    try {
      const [user1, user2] = await Promise.all([
        resolveUser(api, usersData, event, one),
        resolveUser(api, usersData, event, two, event.mentions?.[two])
      ]);
      const [imgUser1, imgUser2] = orderByGender(user1, user2, "FEMALE"); // hug: girl left, boy right
      const [avatar1, avatar2] = await Promise.all([
        loadAvatar(api, usersData, imgUser1.id, imgUser1),
        loadAvatar(api, usersData, imgUser2.id, imgUser2)
      ]);

      let template = null;
      try { template = await withTimeout(loadImage(path.join(__dirname, "assets", "image", "hug-template.jpg")), 5000); } catch {}
      const W = 1080;
      const H = template ? Math.round(1080 * template.height / template.width) : 1073;
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      if (template) {
        // user-supplied hug template full frame
        const s = Math.max(W / template.width, H / template.height);
        ctx.drawImage(template, (W - template.width * s) / 2, (H - template.height * s) / 2, template.width * s, template.height * s);
      } else {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, "#ff9a9e"); g.addColorStop(1, "#fecfef");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.font = "180px Arial"; ctx.textAlign = "center"; ctx.fillText("🫂", W / 2, H * 0.62);
      }
      const r = Math.round(W * 0.11);
      // girl on white-shirt body (left), boy on black-shirt body (right); unknown gender keeps sender/target
      drawCircleAvatar(ctx, avatar1, imgUser1.name, W * 0.32, H * 0.55, r, "#ff2e63");
      drawCircleAvatar(ctx, avatar2, imgUser2.name, W * 0.65, H * 0.60, r, "#ff2e63");

      fs.writeFileSync(outputPath, canvas.toBuffer("image/png"));
      return message.reply(
        { body: `🫂 ${user1.name} hugged ${user2.name} 💞`, attachment: fs.createReadStream(outputPath) },
        () => { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); }
      );
    } catch (error) {
      console.error(error);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      return message.reply("🫂 A warm hug 💞");
    }
  }
};
