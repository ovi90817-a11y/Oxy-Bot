const axios = require("axios");
const fs = require("fs");
const path = require("path");

async function drawQueen(filePath,user1,user2,name1,name2){
  const {createCanvas,loadImage}=require("canvas");
  const W=1000,H=700,canvas=createCanvas(W,H),ctx=canvas.getContext("2d");
  const g=ctx.createLinearGradient(0,0,W,H); g.addColorStop(0,"#ff9a9e"); g.addColorStop(1,"#fecfef");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.textAlign="center"; ctx.font="90px sans-serif"; ctx.fillText("👸 👑 💖",W/2,115);
  async function pic(uid,cx,cy,r,name){
    let drew=false;
    try{ const p=await axios.get(`https://graph.facebook.com/${uid}/picture?width=720&height=720`,{responseType:"arraybuffer",timeout:20000});
      const img=await loadImage(Buffer.from(p.data));
      ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.closePath(); ctx.clip();
      ctx.drawImage(img,cx-r,cy-r,r*2,r*2); ctx.restore(); drew=true; }catch(e){}
    if(!drew){ ctx.fillStyle="#ffffff"; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="#d6336c"; ctx.font="bold 130px sans-serif"; ctx.fillText((name||"U").charAt(0).toUpperCase(),cx,cy+45); }
    ctx.strokeStyle="#ffffff"; ctx.lineWidth=10; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle="#7a103f"; ctx.font="bold 38px sans-serif";
    ctx.fillText(name.length>22?name.slice(0,22)+"…":name,cx,cy+r+55);
  }
  await pic(user1,270,350,165,name1);
  await pic(user2,730,350,165,name2);
  ctx.font="80px sans-serif"; ctx.fillText("💘",W/2,385);
  ctx.fillStyle="#7a103f"; ctx.font="bold 46px sans-serif"; ctx.fillText("MY QUEEN",W/2,650);
  fs.writeFileSync(filePath,canvas.toBuffer("image/png"));
}

module.exports = {
 config:{name:"myqueen",version:"1.8",author:"Excited OVI",category:"love",guide:"{pn} @mention | reply | UID"},
 onStart: async function({api,usersData,event,args}){
  const senderID=event.senderID; let target;
  const mention=event.mentions?Object.keys(event.mentions)[0]:null;
  if(mention) target=mention;
  else if(event.messageReply) target=event.messageReply.senderID;
  else if(args[0]&&/^\d+$/.test(args[0])) target=args[0];
  if(!target) return api.sendMessage("❌ বেবি, কাউকে mention করো, reply দাও, অথবা UID দাও — তাকে তোমার Queen বানাতে!",event.threadID,event.messageID);
  let name1="User",name2="Queen";
  try{ const i1=await usersData.get(senderID); if(i1&&i1.name) name1=i1.name; }catch(e){}
  try{ const i2=await usersData.get(target); if(i2&&i2.name) name2=i2.name; }catch(e){}
  const body=`𝐐𝐮𝐞𝐞𝐧 𝐨𝐟 𝐦𝐲 𝐡𝐞𝐚𝐫𝐭, 𝐫𝐮𝐥𝐞𝐫 𝐨𝐟 𝐦𝐲 𝐰𝐨𝐫𝐥𝐝 👸\n• ${name1}\n• ${name2}`;
  const cacheDir=path.join(__dirname,"cache");
  const file=path.join(cacheDir,`myqueen_${senderID}_${Date.now()}.png`);
  try{
    if(!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir,{recursive:true});
    await drawQueen(file,senderID,target,name1,name2); // local canvas; old pair API dead
    return api.sendMessage({body,attachment:fs.createReadStream(file)},event.threadID,
      ()=>{setTimeout(()=>{try{if(fs.existsSync(file))fs.unlinkSync(file);}catch(e){}},30000).unref?.();},event.messageID);
  }catch(err){
    console.error("myqueen error:",err.message);
    if(fs.existsSync(file)) try{fs.unlinkSync(file);}catch(e){}
    return api.sendMessage(body+"\n👸💖👑",event.threadID,event.messageID); // text fallback, no hard error
  }
 }
};
