const { createCanvas, loadImage } = require('canvas');
const fs = require('fs-extra');
const path = require('path');
const axios = require('axios');

// Never let a slow Facebook CDN / API call hang the command forever
// (bot reacted but never replied). Every external await is timed.
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((res) => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}



async function realAvatar(api, usersData, id) {
  try { const info = await withTimeout(api.getUserInfo(id), 6000); const u = info?.[id] || info; const url = u?.thumbSrc || u?.thumbSrcBig || u?.profilePictureUrl || u?.profilePicture?.uri; if (url) return url; } catch {}
  try { const url = await withTimeout(usersData.getAvatarUrl(id), 6000); if (url && !url.includes("143086968-2856368904622192")) return url; } catch {}
  return null;
}
async function loadAvatar(api, usersData, id) {
  const url = await realAvatar(api, usersData, id);
  if (!url) return null;
  // Download first with a hard timeout; node-canvas loadImage(url)
  // has no timeout and can hang forever on a slow/blocked CDN.
  try {
    const { data } = await axios.get(url, { responseType: "arraybuffer", timeout: 8000, headers: { "User-Agent": "Mozilla/5.0" } });
    return await withTimeout(loadImage(Buffer.from(data)), 5000);
  } catch { return null; }
}
function drawAvatarOrInitial(ctx, img, name, x, y, size) {
  ctx.save(); ctx.beginPath(); ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2); ctx.closePath(); ctx.clip();
  if (img) { const s=Math.max(size/img.width,size/img.height); ctx.drawImage(img,x+(size-img.width*s)/2,y+(size-img.height*s)/2,img.width*s,img.height*s); }
  else { ctx.fillStyle="#1877f2"; ctx.fillRect(x,y,size,size); ctx.fillStyle="#fff"; ctx.font=`bold ${Math.round(size*0.45)}px Arial`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText((name||"?").trim().charAt(0).toUpperCase()||"?",x+size/2,y+size/2); }
  ctx.restore();
}


// User template (assets/image/usta-template.jpg, 665x555): sender kicks
// (usta) from the right, target gets kicked on the left. No gender swap.
// Spots = exact pink-circle centre/size from the user screenshot.
const USTA_SPOTS = {
  target: { x: 0.2504, y: 0.2270, r: 0.0782 }, // left, gets the usta
  sender: { x: 0.8579, y: 0.1811, r: 0.0767 }  // right, gives the usta
};
function fitName(ctx, name, maxWidth, fontSize) {
  let text = String(name || "User");
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  while (text.length > 3 && ctx.measureText(text).width > maxWidth) text = text.slice(0, -2).trim();
  if (text !== String(name || "User")) text += "…";
  return text;
}
function drawUstaSpot(ctx, W, H, spot, img, name) {
  const cx = spot.x * W, cy = spot.y * H, r = spot.r * W;
  drawAvatarOrInitial(ctx, img, name, cx - r, cy - r, r * 2);
  ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.strokeStyle = "#141414"; ctx.lineWidth = 4; ctx.stroke();
  // plain black bold name below the circle, white outline for the line art
  const fontSize = Math.round(W * 0.040);
  const text = fitName(ctx, name, r * 3.4, fontSize);
  ctx.save();
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
  const tw = ctx.measureText(text).width;
  const tx = Math.min(Math.max(cx, tw / 2 + 6), W - tw / 2 - 6);
  const ty = cy + r + Math.round(W * 0.008);
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.16));
  ctx.strokeText(text, tx, ty);
  ctx.fillStyle = "#111111";
  ctx.fillText(text, tx, ty);
  ctx.restore();
}

module.exports = {
  config: {
    name: "usta",
    version: "1.0",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    shortDescription: "Custom usta (kick) image with circular avatars",
    longDescription: "Custom usta (kick) image with your own template and circular avatars",
    category: "FUN & SOCIAL",
    guide: { en: "{pn} @tag" }
  },

  langs: {
    en: { noTag: "যারে উষ্টা মারবি ওরে মেনশন দে 😒" }
  },

  onStart: async function({ api, event, message, usersData, getLang }) {

    const uid1 = event.senderID;
    const mentions = Object.keys(event.mentions || {});
    const uid2 = mentions[0] || (event.messageReply?.senderID || null);
    if (!uid2) return message.reply(getLang("noTag"));

    const owners=(global.GoatBot?.config?.adminBot||[]).map(String);
    if (owners.includes(String(uid2)) && !owners.includes(String(uid1))) return message.reply("😤 আমার boss-কে usta দেওয়া যাবে না!");
    const name1 = await withTimeout(usersData.getName(uid1), 5000, null) || "User";
    const name2 = (event.mentions?.[uid2] || await withTimeout(usersData.getName(uid2), 5000, null) || "User").replace(/^@/,"");
    const tmpDir = path.join(__dirname, 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);

    const loadTemplate = async () => {
      try {
        return await withTimeout(loadImage(path.join(__dirname, "assets", "image", "usta-template.jpg")), 5000);
      } catch { return null; }
    };
    const [template, img1, img2] = await Promise.all([
      loadTemplate(),
      loadAvatar(api, usersData, uid1),
      loadAvatar(api, usersData, uid2)
    ]);
    if (!template) return message.reply(`🦶 ${name1} ${name2}-কে উষ্টা মারল! ধুম্মম্ম!`);

    const filePath = path.join(tmpDir, `usta_${uid1}_${uid2}.png`);
    try {
      const W = 1080;
      const H = Math.round(W * template.height / template.width);
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(template, 0, 0, W, H);
      drawUstaSpot(ctx, W, H, USTA_SPOTS.sender, img1, name1);
      drawUstaSpot(ctx, W, H, USTA_SPOTS.target, img2, name2);
      fs.writeFileSync(filePath, canvas.toBuffer("image/png"));
    } catch {
      return message.reply(`🦶 ${name1} ${name2}-কে উষ্টা মারল! ধুম্মম্ম!`);
    }

    message.reply({
      body: `🦶 ${name1} ${name2}-কে উষ্টা মারল! ধুম্মম্ম!`,
      attachment: fs.createReadStream(filePath)
    }, () => {
      try { fs.unlinkSync(filePath); } catch {}
    });
  }
};
