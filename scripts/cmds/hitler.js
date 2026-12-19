const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
 config:{ name:"hitler", version:"2.8", author:"Excited OVI", countDown:10, role:0,
  description:{bn:"কাউকে hitler effect দাও",en:"Give someone a hitler effect",vi:"Tạo hiệu ứng hitler cho ai đó"},
  category:"fun",
  guide:{bn:"   {pn} <@tag>: tag করে effect দাও\n   {pn} <uid>: UID দিয়ে বানাও\n   (অথবা message-এ reply দাও)",en:"   {pn} <@tag>: Give hitler effect by tagging\n   {pn} <uid>: Create effect using UID\n   (Or use by replying to a message)",vi:"   {pn} <@tag>: Tạo hiệu ứng hitler"} },
 langs:{
  bn:{noTarget:"× বেবি, কাউকে mention করো, reply দাও, অথবা UID দাও।",success:"Baby, it’s just for fun. Don’t take it seriously.\n• 𝐄𝐟𝐟𝐞𝐜𝐭: 𝐇𝐢𝐭𝐥𝐞𝐫\n• 𝐓𝐚𝐫𝐠𝐞𝐭: %1",error:"😔 দুঃখিত বেবি, এখন hitler effect বানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"},
  en:{noTarget:"× Baby, mention, reply, or provide UID of the target.",success:"Baby, it’s just for fun. Don’t take it seriously.\n• 𝐄𝐟𝐟𝐞𝐜𝐭: 𝐇𝐢𝐭𝐥𝐞𝐫\n• 𝐓𝐚𝐫𝐠𝐞𝐭: %1",error:"😔 দুঃখিত বেবি, এখন hitler effect বানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"},
  vi:{noTarget:"× Cưng ơi, hãy gắn thẻ, phản hồi hoặc cung cấp UID mục tiêu.",success:"Baby, it’s just for fun. Don’t take it seriously.\n• 𝐄𝐟𝐟𝐞𝐜𝐭: 𝐇𝐢𝐭𝐥𝐞𝐫\n• 𝐓𝐚𝐫𝐠𝐞𝐭: %1",error:"😔 দুঃখিত বেবি, এখন hitler effect বানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"}
 },
 onStart: async function({api,event,args,message,getLang}){
  const {senderID,mentions,messageReply,messageID}=event; let id2;
  if(messageReply) id2=messageReply.senderID;
  else if(mentions&&Object.keys(mentions).length>0) id2=Object.keys(mentions)[0];
  else if(args[0]&&!isNaN(args[0])) id2=args[0];
  else id2=senderID;
  if(!id2) return message.reply(getLang("noTarget"));
  let targetName="User";
  try{ const u=await api.getUserInfo(id2); if(u&&u[id2]) targetName=u[id2].name||u[id2].firstName||"User"; }catch(e){}
  try{api.setMessageReaction("⏳",messageID,()=>{},true);}catch(e){}
  const cacheDir=path.join(__dirname,"cache"), filePath=path.join(cacheDir,`hitler_${id2}.png`);
  try{
    if(!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir,{recursive:true});
    // Build locally with canvas (old MahMUD API is dead), same pattern as murgi.js
    const {createCanvas,loadImage}=require("canvas");
    const W=800,H=800,canvas=createCanvas(W,H),ctx=canvas.getContext("2d");
    const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,"#3a3a3a"); g.addColorStop(1,"#111111");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    const cx=W/2,cy=360,r=210; let drew=false;
    try{
      const pic=await axios.get(`https://graph.facebook.com/${id2}/picture?width=720&height=720`,{responseType:"arraybuffer",timeout:20000});
      const img=await loadImage(Buffer.from(pic.data));
      ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.closePath(); ctx.clip();
      ctx.drawImage(img,cx-r,cy-r,r*2,r*2); ctx.restore(); drew=true;
    }catch(e){}
    if(!drew){ ctx.fillStyle="#ffffff"; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="#333333"; ctx.font="bold 200px sans-serif"; ctx.textAlign="center";
      ctx.fillText((targetName||"U").charAt(0).toUpperCase(),cx,cy+70); }
    ctx.strokeStyle="#ffffff"; ctx.lineWidth=12; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();
    // cap + small moustache (fun effect)
    ctx.fillStyle="#222222"; ctx.beginPath(); ctx.ellipse(cx,cy-r+40,r*0.95,80,0,Math.PI,0); ctx.fill();
    ctx.fillRect(cx-r,cy-r+28,r*2,26);
    ctx.fillStyle="#111111"; ctx.fillRect(cx-42,cy+62,84,30);
    ctx.fillStyle="#ffffff"; ctx.textAlign="center"; ctx.font="bold 66px sans-serif"; ctx.fillText("HITLER EFFECT",cx,710);
    ctx.font="bold 40px sans-serif";
    ctx.fillText(targetName.length>28?targetName.slice(0,28)+"…":targetName,cx,765);
    fs.writeFileSync(filePath,canvas.toBuffer("image/png"));
    try{api.setMessageReaction("🪽",messageID,()=>{},true);}catch(e){}
    return message.reply({body:getLang("success",targetName),attachment:fs.createReadStream(filePath)},
      ()=>{setTimeout(()=>{try{if(fs.existsSync(filePath))fs.unlinkSync(filePath);}catch(e){}},30000).unref?.();});
  }catch(err){
    console.error("hitler error:",err.message);
    if(fs.existsSync(filePath)) try{fs.unlinkSync(filePath);}catch(e){}
    // Never fail hard: text fallback if canvas/profile unavailable
    try{api.setMessageReaction("🪽",messageID,()=>{},true);}catch(e){}
    return message.reply(getLang("success",targetName));
  }
 }
};
