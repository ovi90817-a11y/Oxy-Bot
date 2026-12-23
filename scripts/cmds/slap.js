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

module.exports = {
  config: {
    name: "slap",
    version: "4.1",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    shortDescription: "Custom slap image with circular avatars",
    longDescription: "Custom slap image with your own template and circular avatars",
    category: "FUN & SOCIAL",
    guide: { en: "{pn} @tag" }
  },

  langs: {
    en: { noTag: "যারে থাপড়াবি ওরে মেনশন দে 😒" }
  },

  onStart: async function({ api, event, message, usersData, getLang }) {

    const uid1 = event.senderID;
    const mentions = Object.keys(event.mentions || {});
    const uid2 = mentions[0] || (event.messageReply?.senderID || null);
    if (!uid2) return message.reply(getLang("noTag"));

    const owners=(global.GoatBot?.config?.adminBot||[]).map(String);
    if (owners.includes(String(uid2)) && !owners.includes(String(uid1))) return message.reply("😤 আমার boss-কে slap দেওয়া যাবে না!");
    const name1 = await withTimeout(usersData.getName(uid1), 5000, null) || "User";
    const name2 = (event.mentions?.[uid2] || await withTimeout(usersData.getName(uid2), 5000, null) || "User").replace(/^@/,"");
    const tmpDir = path.join(__dirname, 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);

    const templateUrl = "https://i.postimg.cc/pdX3tmTt/xalmanx211.png";
    const loadTemplate = async () => {
      try {
        const { data } = await axios.get(templateUrl, { responseType: "arraybuffer", timeout: 8000, headers: { "User-Agent": "Mozilla/5.0" } });
        return await withTimeout(loadImage(Buffer.from(data)), 5000);
      } catch { return null; }
    };
    const [template, img1, img2] = await Promise.all([
      loadTemplate(),
      loadAvatar(api, usersData, uid1),
      loadAvatar(api, usersData, uid2)
    ]);
    if (!template) return message.reply(`👋 ${name1} slapped ${name2}! thassssshshhhhh!`);

    const canvas = createCanvas(template.width, template.height);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(template, 0, 0);

    drawAvatarOrInitial(ctx, img1, name1, 165, 230, 90);
    drawAvatarOrInitial(ctx, img2, name2, 235, 500, 110);

    const filePath = path.join(tmpDir, `slap_${uid1}_${uid2}.png`);
    fs.writeFileSync(filePath, canvas.toBuffer("image/png"));

    message.reply({
      body: `👋 ${name1} slapped ${name2}! thassssshshhhhh!`,
      attachment: fs.createReadStream(filePath)
    }, () => {
      try { fs.unlinkSync(filePath); } catch {}
    });
  }
};
