const fs = require("fs");
const path = require("path");

// Local Free Fire characters (old MahMUD API is dead / baseApiUrl.json 404)
const CHARACTERS = [
 { name:"Alok", aliases:["dj alok"], emoji:"🎧", color:"#7b2ff7", hint:"DJ, Drop the Beat — aura দিয়ে HP ও speed বাড়ায়" },
 { name:"Kelly", aliases:[], emoji:"🏃‍♀️", color:"#ff7b00", hint:"Sprinter — দৌড়ের speed বাড়ায়" },
 { name:"Hayato", aliases:[], emoji:"⚔️", color:"#c1121f", hint:"Samurai, Bushido — HP কমলে armor penetration বাড়ে" },
 { name:"Chrono", aliases:[], emoji:"🛡️", color:"#118ab2", hint:"Time Turner — force field shield তৈরি করে" },
 { name:"Wukong", aliases:["monkey"], emoji:"🐒", color:"#2a9d8f", hint:"Camouflage — ঝোপে পরিণত হতে পারে" },
 { name:"Moco", aliases:[], emoji:"💻", color:"#4361ee", hint:"Hacker — গুলি লাগা শত্রুকে tag করে দেখায়" },
 { name:"Antonio", aliases:[], emoji:"🕴️", color:"#343a40", hint:"Gangster — ম্যাচের শুরুতে extra HP পায়" },
 { name:"Caroline", aliases:[], emoji:"🔫", color:"#ef476f", hint:"Shotgun ব্যবহারে movement speed বাড়ে" },
 { name:"Rafael", aliases:[], emoji:"🎯", color:"#606c38", hint:"Sniper — গুলির শব্দ ও minimap-এ অবস্থান লুকায়" },
 { name:"Kla", aliases:[], emoji:"🥊", color:"#9d0208", hint:"Muay Thai — fist damage অনেক বেশি" },
 { name:"Maxim", aliases:[], emoji:"🍄", color:"#588157", hint:"Gluttony — mushroom ও medkit দ্রুত খায়/ব্যবহার করে" },
 { name:"Paloma", aliases:[], emoji:"💃", color:"#b56576", hint:"Arms-dealing — AR ammo backpack-এ জায়গা নেয় না" },
 { name:"Miguel", aliases:[], emoji:"🪖", color:"#386641", hint:"Crazy Slayer — kill করলে EP পায়" },
 { name:"Shani", aliases:[], emoji:"🔧", color:"#f4a261", hint:"Gear Recycle — kill করলে armor durability ফেরত পায়" },
 { name:"Steffie", aliases:[], emoji:"🎨", color:"#e76f51", hint:"Graffiti's Blessing — explosive damage কমায়" },
 { name:"Joseph", aliases:[], emoji:"🚗", color:"#264653", hint:"Nutty Movement — damage খেলে speed বাড়ে" },
 { name:"Nikita", aliases:[], emoji:"👩‍💼", color:"#7209b7", hint:"Firearms Expert — SMG reload দ্রুত হয়" },
 { name:"Ford", aliases:[], emoji:"⛑️", color:"#457b9d", hint:"Iron Will — safe zone-এর বাইরে HP কম হারায়" },
 { name:"Andrew", aliases:[], emoji:"👮", color:"#1d3557", hint:"Armor Specialist — vest-এর durability loss কমে" },
 { name:"Dasha", aliases:[], emoji:"🛹", color:"#06d6a0", hint:"Partying On — fall damage ও recoil কমে" }
];
const norm = s => String(s||"").trim().toLowerCase().replace(/\s+/g," ");

function drawCard(ch, filePath) {
  const { createCanvas } = require("canvas");
  const W=800,H=800, canvas=createCanvas(W,H), ctx=canvas.getContext("2d");
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,ch.color); g.addColorStop(1,"#111111");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.fillStyle="rgba(255,255,255,0.15)"; ctx.beginPath(); ctx.arc(W/2,320,210,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle="#ffffff"; ctx.lineWidth=10; ctx.stroke();
  ctx.textAlign="center"; ctx.font="190px sans-serif"; ctx.fillText(ch.emoji,W/2,395);
  ctx.fillStyle="#ffffff"; ctx.font="bold 64px sans-serif"; ctx.fillText("WHO AM I?",W/2,610);
  ctx.font="bold 34px sans-serif";
  // simple word wrap for hint
  const words=ch.hint.split(" "); let line="", y=670;
  for (const w of words) { if ((line+" "+w).length>42){ctx.fillText(line,W/2,y);y+=44;line=w;} else line=line?line+" "+w:w; }
  if(line) ctx.fillText(line,W/2,y);
  fs.writeFileSync(filePath, canvas.toBuffer("image/png"));
}

module.exports = {
 config:{ name:"freefire", aliases:["ffqz","ffgame","ffquiz","ff"], version:"1.8", author:"Excited OVI", countDown:10, role:0,
  description:{bn:"ফ্রি ফায়ার ক্যারেক্টার দেখে নাম অনুমান করার খেলা",en:"Guess the Free Fire character name by looking at the image",vi:"Đoán tên nhân vật Free Fire"},
  category:"game", guide:{bn:"   {pn}: গেমটি শুরু করতে লিখুন",en:"   {pn}: Type to start the game",vi:"   {pn}: Nhập để bắt đầu"} },
 langs:{
  bn:{start:"একটি ফ্রি ফায়ার ক্যারেক্টার এসেছে! ছবি ও hint দেখে নাম বলতে পারো বেবি?\n💡 Hint: %1",correct:"✅ | একদম সঠিক উত্তর বেবি!\n\nতুমি জিতেছো %1 কয়েন এবং %2 এক্সপি।",wrong:"❌ | উত্তরটি ভুল হয়েছে বেবি!\n\n🔥 সঠিক উত্তর ছিল: %1",notYour:"× বেবি, এটি তোমার জন্য নয়! নিজের জন্য গেম শুরু করো। >🐸",error:"😔 দুঃখিত বেবি, এখন গেম শুরু করা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"},
  en:{start:"A Free Fire character has appeared! Guess the name, baby.\n💡 Hint: %1",correct:"✅ | Correct answer, baby!\n\nYou have earned %1 coins and %2 exp.",wrong:"❌ | Wrong Answer, baby!\n\nThe Correct answer was: %1",notYour:"× This is not your game, baby! >🐸",error:"😔 Sorry baby, couldn't start the game now. Try again later."},
  vi:{start:"🔫 | Một nhân vật Free Fire đã xuất hiện! Đoán tên đi cưng. 😘\n💡 Hint: %1",correct:"✅ | Đáp án chính xác cưng ơi!\n\nBạn nhận được %1 xu và %2 exp.",wrong:"❌ | Sai rồi cưng ơi!\n\n🔥 Đáp án đúng là: %1",notYour:"× Đây không phải trò chơi của bạn cưng à! >🐸",error:"😔 Xin lỗi cưng, thử lại sau nhé."}
 },
 onReply: async function({api,event,Reply,usersData,getLang}){
  const {character,aliases,author}=Reply; const getCoin=500,getExp=121;
  if(event.senderID!==author) return api.sendMessage(getLang("notYour"),event.threadID,event.messageID);
  const reply=norm(event.body);
  try{ await api.unsendMessage(Reply.messageID); }catch(e){}
  if(reply===norm(character)||(aliases||[]).some(a=>norm(a)===reply)){
    try{ const u=await usersData.get(event.senderID); u.money=(u.money||0)+getCoin; u.exp=(u.exp||0)+getExp; await usersData.set(event.senderID,u);}catch(e){}
    return api.sendMessage(getLang("correct",getCoin,getExp),event.threadID,event.messageID);
  }
  return api.sendMessage(getLang("wrong",character),event.threadID,event.messageID);
 },
 onStart: async function({api,event,getLang}){
  try{
    const ch=CHARACTERS[Math.floor(Math.random()*CHARACTERS.length)];
    const cacheDir=path.join(__dirname,"cache"); if(!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir,{recursive:true});
    const filePath=path.join(cacheDir,`ffqz_${event.senderID}_${Date.now()}.png`);
    let attachment=null;
    try{ drawCard(ch,filePath); attachment=fs.createReadStream(filePath); }catch(e){ console.error("ffqz canvas:",e.message); }
    const body=getLang("start",ch.hint)+(attachment?"":`\n${ch.emoji} ক্যারেক্টারটির নাম reply দিয়ে বলো।`);
    return api.sendMessage(attachment?{body,attachment}:body,event.threadID,(err,info)=>{
      setTimeout(()=>{try{if(fs.existsSync(filePath))fs.unlinkSync(filePath);}catch(e){}},30000).unref?.();
      if(err||!info) return;
      if(global.GoatBot&&global.GoatBot.onReply) global.GoatBot.onReply.set(info.messageID,{commandName:this.config.name,type:"reply",messageID:info.messageID,author:event.senderID,character:ch.name,aliases:ch.aliases});
      setTimeout(()=>{try{api.unsendMessage(info.messageID);}catch(e){}},40000);
    },event.messageID);
  }catch(error){ console.error("ffqz error:",error.message); return api.sendMessage(getLang("error"),event.threadID,event.messageID); }
 }
};
