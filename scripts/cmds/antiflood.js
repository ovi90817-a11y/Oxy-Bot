const hits=new Map(); const warned=new Map();
function isOwner(id){try{return (global.GoatBot.config.adminBot||[]).map(String).includes(String(id));}catch(e){return false;}}
module.exports={config:{name:"antiflood",version:"1.0",author:"Excited OVI",countDown:5,role:1,category:"box chat",description:{en:"Warn members who flood (more than 6 messages in 10 seconds)"},guide:{en:"{pn} on | off | status"}},
onStart:async({message,event,args,threadsData})=>{
 const sub=(args[0]||"status").toLowerCase();
 if(sub==="on"||sub==="off"){await threadsData.set(event.threadID,sub==="on","data.antiflood");return message.reply(sub==="on"?"🌊🚫 Antiflood চালু হয়েছে। ১০ সেকেন্ডে ৬টার বেশি message দিলে warning যাবে।":"🌊✅ Antiflood বন্ধ হয়েছে।");}
 const on=await threadsData.get(event.threadID,"data.antiflood",false);
 return message.reply(`🌊 Antiflood এখন ${on?"চালু ✅":"বন্ধ ❌"}\nচালু করতে: -antiflood on`);},
onChat:async({event,api,threadsData,message})=>{
 if(!event.body)return;
 const td=global.db&&global.db.allThreadData?global.db.allThreadData.find(t=>t.threadID===event.threadID):null;
 const on=td?td.data&&td.data.antiflood:await threadsData.get(event.threadID,"data.antiflood",false);
 if(!on)return;
 if(String(event.senderID)===String(api.getCurrentUserID())||isOwner(event.senderID))return;
 const key=event.threadID+":"+event.senderID; const now=Date.now();
 const arr=(hits.get(key)||[]).filter(t=>now-t<10000); arr.push(now); hits.set(key,arr);
 if(arr.length>6&&(now-(warned.get(key)||0)>60000)){warned.set(key,now);return message.reply("⚠️ আস্তে আস্তে! একসাথে এত message দিও না, flood হচ্ছে। 🌊");}}};
