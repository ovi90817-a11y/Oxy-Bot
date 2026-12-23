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


// New user template (assets/image/rip-template.jpg, 648x671): tombstone
// with the target's avatar in the pink circle, name + today's date below
// it, 😔💔🤣 emojis are part of the template. Sender is not in the picture.
// Spot = exact pink-circle centre/size from the user screenshot.
const RIP_SPOT = { x: 0.2608, y: 0.2459, r: 0.0756 };
const TEXT_X = 0.2809; // centre of the tombstone text block
function fitFont(ctx, text, startSize, maxWidth) {
  let size = startSize;
  ctx.font = `bold ${size}px Arial, sans-serif`;
  while (size > 22 && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `bold ${size}px Arial, sans-serif`;
  }
  let out = String(text);
  while (out.length > 3 && ctx.measureText(out).width > maxWidth) out = out.slice(0, -2).trim();
  if (out !== String(text)) out += "…";
  return { text: out, size };
}
function drawStoneText(ctx, W, H, text, yFrac, startSize) {
  const { text: fitted, size } = fitFont(ctx, text, startSize, W * 0.255);
  ctx.save();
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(40,40,40,0.85)";
  ctx.lineWidth = Math.max(3, Math.round(size * 0.14));
  ctx.strokeText(fitted, TEXT_X * W, yFrac * H);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(fitted, TEXT_X * W, yFrac * H);
  ctx.restore();
}
function todayDhaka() {
  // DD/MM/YYYY in Asia/Dhaka
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric"
  }).format(new Date());
}

module.exports = {
  config: {
    name: "rip",
    version: "3.7",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    shortDescription: "RIP tombstone image with circular avatar",
    longDescription: "RIP tombstone image with the mentioned person's avatar, name and today's date on the tombstone",
    category: "FUN & SOCIAL",
    guide: { en: "{pn} @mention | reply | uid" }
  },

  langs: {
    en: { noTag: "Please mention a user, reply to a message, or provide a UID." }
  },

  onStart: async function({ api, event, args, message, usersData, getLang }) {

    const uid1 = event.senderID;
    const mentions = Object.keys(event.mentions || {});
    const uid2 = mentions[0] || (event.messageReply?.senderID || null) || (args?.length > 0 && !isNaN(args[0]) ? args[0] : null);
    if (!uid2) return message.reply(getLang("noTag"));

    const owners=(global.GoatBot?.config?.adminBot||[]).map(String);
    if (owners.includes(String(uid2)) && !owners.includes(String(uid1))) return message.reply("😤 আমার boss-কে RIP করা যাবে না!");
    const name1 = await withTimeout(usersData.getName(uid1), 5000, null) || "Someone";
    const name2 = (event.mentions?.[uid2] || await withTimeout(usersData.getName(uid2), 5000, null) || "Someone").replace(/^@/,"");
    const body = `R.I.P ⚰️🕊️\nশোনা যাচ্ছে ${name2}-এর কবরের ওপর দাঁড়িয়ে ফুল দিয়ে শোক প্রকাশ করছেন স্বয়ং ${name1}!\n\n"সবাই একদিন চলে যাবে, কিন্তু এই স্মৃতি থেকে যাবে!" 😢🥀`;
    const tmpDir = path.join(__dirname, 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);

    const loadTemplate = async () => {
      try {
        return await withTimeout(loadImage(path.join(__dirname, "assets", "image", "rip-template.jpg")), 5000);
      } catch { return null; }
    };
    const [template, img2] = await Promise.all([
      loadTemplate(),
      loadAvatar(api, usersData, uid2)
    ]);
    if (!template) return message.reply(body);

    const filePath = path.join(tmpDir, `rip_${uid1}_${uid2}.png`);
    try {
      const W = 1080;
      const H = Math.round(W * template.height / template.width);
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(template, 0, 0, W, H);
      const cx = RIP_SPOT.x * W, cy = RIP_SPOT.y * H, r = RIP_SPOT.r * W;
      drawAvatarOrInitial(ctx, img2, name2, cx - r, cy - r, r * 2);
      ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
      ctx.strokeStyle = "#141414"; ctx.lineWidth = 4; ctx.stroke();
      drawStoneText(ctx, W, H, name2, 0.310, Math.round(W * 0.052));
      drawStoneText(ctx, W, H, `date : ${todayDhaka()}`, 0.380, Math.round(W * 0.046));
      fs.writeFileSync(filePath, canvas.toBuffer("image/png"));
    } catch {
      return message.reply(body);
    }

    message.reply({
      body,
      attachment: fs.createReadStream(filePath)
    }, () => {
      try { fs.unlinkSync(filePath); } catch {}
    });
  }
};
