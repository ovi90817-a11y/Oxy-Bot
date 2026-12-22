function isOwner(id){try{return (global.GoatBot.config.adminBot||[]).map(String).includes(String(id));}catch(e){return false;}}
module.exports={config:{name:"antilink",aliases:["antilink2"],version:"1.0",author:"Excited OVI",countDown:5,role:1,category:"box chat",description:{en:"Block links in group (admins exempt, 3 strikes = kick if bot is admin)"},guide:{en:"{pn} on | off | status"}},
onStart:async({message,event,args,threadsData})=>{
 const sub=(args[0]||"status").toLowerCase();
 if(sub==="on"||sub==="off"){await threadsData.set(event.threadID,sub==="on","data.antilink");return message.reply(sub==="on"?"🔗🚫 Antilink চালু হয়েছে। Admin ছাড়া কেউ link দিলে warning যাবে, ৩ বার হলে kick হবে (bot admin থাকলে)।":"🔗✅ Antilink বন্ধ হয়েছে।");}
 const on=await threadsData.get(event.threadID,"data.antilink",false);
 return message.reply(`🔗 Antilink এখন ${on?"চালু ✅":"বন্ধ ❌"}\nচালু করতে: -antilink on`);},
onChat:async({event,api,threadsData,message})=>{
 if(!event.body||event.isGroup===false)return;
 if(!/(https?:\/\/|www\.)[^\s]+/i.test(event.body))return;
 const td=global.db&&global.db.allThreadData?global.db.allThreadData.find(t=>t.threadID===event.threadID):null;
 const on=td?td.data&&td.data.antilink:await threadsData.get(event.threadID,"data.antilink",false);
 if(!on)return;
 if(String(event.senderID)===String(api.getCurrentUserID())||isOwner(event.senderID))return;
 let adminIDs=[];try{adminIDs=(td&&td.adminIDs)||await threadsData.get(event.threadID,"adminIDs",[]);}catch(e){}
 if((adminIDs||[]).map(String).includes(String(event.senderID)))return;
 try{api.unsendMessage(event.messageID);}catch(e){}
 const strikes=await threadsData.get(event.threadID,"data.antilinkStrikes",{});
 strikes[event.senderID]=(strikes[event.senderID]||0)+1;
 await threadsData.set(event.threadID,strikes,"data.antilinkStrikes");
 if(strikes[event.senderID]>=3){
   strikes[event.senderID]=0;await threadsData.set(event.threadID,strikes,"data.antilinkStrikes");
   if((adminIDs||[]).map(String).includes(String(api.getCurrentUserID()))){
     return api.removeUserFromGroup(event.senderID,event.threadID,err=>{if(!err)message.send("🚫 ৩ বার link দেওয়ায় একজনকে group থেকে kick করা হয়েছে।");});
   }
   return message.reply("⚠️ ৩ বার link দিয়েছো! Bot admin না থাকায় kick করা গেল না, admin-রা দেখো।");
 }
 return message.reply(`⚠️ এই group-এ link দেওয়া নিষেধ! Warning ${strikes[event.senderID]}/3`);}};
