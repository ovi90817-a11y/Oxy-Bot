const fs = require("fs-extra");
const { createCanvas, loadImage } = require("canvas");
async function realAvatar(api, usersData, id) {
  try { const info = await api.getUserInfo(id); const u = info?.[id] || info; const url = u?.thumbSrc || u?.thumbSrcBig || u?.profilePictureUrl || u?.profilePicture?.uri; if (url) return url; } catch {}
  try { const url = await usersData.getAvatarUrl(id); if (url && !url.includes("143086968-2856368904622192")) return url; } catch {}
  return null;
}
async function loadAvatar(api, usersData, id) { const url = await realAvatar(api, usersData, id); if (!url) return null; try { return await loadImage(url); } catch { return null; } }
function drawAvatarOrInitial(ctx, img, name, x, y, size) {
  ctx.save(); ctx.beginPath(); ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2); ctx.closePath(); ctx.clip();
  if (img) { const s=Math.max(size/img.width,size/img.height); ctx.drawImage(img,x+(size-img.width*s)/2,y+(size-img.height*s)/2,img.width*s,img.height*s); }
  else { ctx.fillStyle="#1877f2"; ctx.fillRect(x,y,size,size); ctx.fillStyle="#fff"; ctx.font=`bold ${Math.round(size*0.45)}px Arial`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText((name||"?").trim().charAt(0).toUpperCase()||"?",x+size/2,y+size/2); }
  ctx.restore();
}


module.exports = {
  config: {
    name: "hug",
    version: "1.1.0",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    longDescription: "{p}hug @mention someone you want to hug that person 🫂",
    category: "funny",
    guide: "{p}hug and mention someone you want to hug 🥴",
    usePrefix: true,// you can use this command without prefix, juat set it to false.
    premium: false,
    notes: "Excited OVI"
  },

  onStart: async function ({ api, message, event, usersData }) {
    const config = module.exports.config;
    const eAuth = "RXhjaXRlZCBPVkk=";
    const dAuth = Buffer.from(eAuth, "base64").toString("utf8");
    if (config.author !== dAuth) {
      return message.reply("⚠️ Command author mismatch. Please restore original author name to use this command.");
    }

    let one = event.senderID, two;
    const mention = Object.keys(event.mentions);
    
    if(mention.length > 0){
        two = mention[0];
    }else if(event.type === "message_reply") {
        two = event.messageReply.senderID;
    }else{
        return message.reply("কাউকে mention বা reply করে hug দাও 🫂")
    };

    try {
      const owners=(global.GoatBot?.config?.adminBot||[]).map(String);
      if (owners.includes(String(two)) && !owners.includes(String(one))) return message.reply("😤 আমার boss-কে hug দেওয়া যাবে না!");
      const name1 = await usersData.getName(one).catch(()=>null) || "User";
      const name2 = (event.mentions?.[two] || await usersData.getName(two).catch(()=>null) || "User").replace(/^@/,"");

      const canvas = createCanvas(800, 750);
      const ctx = canvas.getContext("2d");

      try {
        const background = await loadImage("https://files.catbox.moe/qxovn9.jpg");
        ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
      } catch (e) {
        const g = ctx.createLinearGradient(0, 0, 800, 750);
        g.addColorStop(0, "#ff9a9e"); g.addColorStop(1, "#fecfef");
        ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = "120px Arial"; ctx.textAlign = "center"; ctx.fillText("🫂", 400, 420);
      }

      const avatar1 = await loadAvatar(api, usersData, one);
      const avatar2 = await loadAvatar(api, usersData, two);
      drawAvatarOrInitial(ctx, avatar1, name1, 525, 255, 170);
      drawAvatarOrInitial(ctx, avatar2, name2, 145, 265, 170);

      fs.ensureDirSync(`${__dirname}/tmp`);
      const outputPath = `${__dirname}/tmp/hug_${Date.now()}.png`;
      const buffer = canvas.toBuffer("image/png");
      fs.writeFileSync(outputPath, buffer);

      message.reply(
        {
          body: `🫂 ${name1} hugged ${name2} 💞`,
          attachment: fs.createReadStream(outputPath)
        },
        () => fs.unlinkSync(outputPath)
      );
    } catch (error) {
      console.error(error.message);
      message.reply("🫂 A warm hug 💞");
    }
  }
};
