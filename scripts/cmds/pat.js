function isOwner(id){try{return (global.GoatBot.config.adminBot||[]).map(String).includes(String(id));}catch(e){return false;}}
module.exports={config:{name:"pat",version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"fun",description:{en:"Pat someone"},guide:{en:"{pn} @tag | reply"}},
onStart:async({message,event,usersData})=>{
 let target=null;
 if(Object.keys(event.mentions||{}).length)target=Object.keys(event.mentions)[0];
 else if(event.messageReply&&event.messageReply.senderID)target=event.messageReply.senderID;
 if(!target)return message.reply("🥺 কাউকে tag করো বা reply করে -pat দাও।");
 if(isOwner(target)&&!isOwner(event.senderID))return message.reply("😤 আমার boss-কে pat দেওয়া যাবে না!");
 const name=await usersData.getName(target).catch(()=>null)||"বন্ধু";
 const lines=[`🥺 ${name}-এর মাথায় আলতো করে pat দিলাম... সব ঠিক হয়ে যাবে।`,`🫳 ${name}, pat pat! মন খারাপ কোরো না।`,`💛 ${name}-কে একটা নরম pat, অনেক ভালোবাসা সহ।`];
 return message.reply(lines[Math.floor(Math.random()*lines.length)]);}};
