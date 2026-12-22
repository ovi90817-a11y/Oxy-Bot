function isOwner(id){try{return (global.GoatBot.config.adminBot||[]).map(String).includes(String(id));}catch(e){return false;}}
module.exports={config:{name:"love",aliases:["love1"],version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"fun",description:{en:"Love compatibility % between you and someone"},guide:{en:"{pn} @tag | reply"}},
onStart:async({message,event,usersData})=>{
 let target=null;
 if(Object.keys(event.mentions||{}).length)target=Object.keys(event.mentions)[0];
 else if(event.messageReply&&event.messageReply.senderID)target=event.messageReply.senderID;
 if(!target)return message.reply("💘 কাউকে tag করো বা reply করে -love দাও।");
 if(isOwner(target)&&!isOwner(event.senderID))return message.reply("😤 আমার boss-এর সঙ্গে love test হবে না!");
 const a=await usersData.getName(event.senderID).catch(()=>null)||"তুমি";
 const b=await usersData.getName(target).catch(()=>null)||"বন্ধু";
 const key=[String(event.senderID),String(target)].sort().join(":");
 let h=0;for(const ch of key)h=(h*31+ch.charCodeAt(0))>>>0;
 const pct=h%101;
 const bar="❤️".repeat(Math.round(pct/10))+"🤍".repeat(10-Math.round(pct/10));
 const verdict=pct>=90?"🔥 জন্মজন্মান্তরের জুটি!":pct>=70?"💖 দারুণ মিল!":pct>=50?"💗 ভালোই মিল আছে।":pct>=30?"💛 বন্ধুত্বই ভালো।":"💔 কষ্ট আছে...";
 return message.reply(`💘 Love test\n━━━━━━━━━━━━━━\n${a} ❤️ ${b}\n${bar} ${pct}%\n${verdict}`);}};
