// Reminder: -remind 10m text  (s/m/h)
module.exports={config:{name:"remind",aliases:["reminder"],version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"utility",description:{en:"Set a reminder"},guide:{en:"{pn} 10m text"}},
onStart:async({event,message,args})=>{
 const m=String(args?.[0]||"").match(/^(\d+)(s|m|h)$/i);
 if(!m)return message.reply("এভাবে লিখো: -remind 10m খাবার খাও");
 const ms=parseInt(m[1],10)*({s:1000,m:60000,h:3600000}[m[2].toLowerCase()]);
 if(ms>86400000)return message.reply("সর্বোচ্চ 24h পর্যন্ত reminder দেওয়া যাবে।");
 const text=(args||[]).slice(1).join(" ")||"Reminder!";
 const {threadID,senderID}=event;
 await message.reply(`⏰ ঠিক আছে, ${m[1]}${m[2]} পরে মনে করিয়ে দেবো।`);
 setTimeout(()=>{try{message.send({body:`⏰ Reminder: ${text}`,mentions:[{id:senderID,tag:""}]});}catch(e){}},ms);
}};
