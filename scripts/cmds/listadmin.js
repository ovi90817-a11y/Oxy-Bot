module.exports={config:{name:"listadmin",aliases:["boxadmin"],version:"1.0",author:"Excited OVI",countDown:5,role:0,category:"box chat",description:{en:"List group admins"},guide:{en:"{pn}"}},
onStart:async({message,event,api,threadsData,usersData})=>{
 let adminIDs=[];
 try{const ti=await api.getThreadInfo(event.threadID);adminIDs=(ti.adminIDs||[]).map(a=>String(a.id||a));}catch(e){}
 if(!adminIDs.length){try{adminIDs=(await threadsData.get(event.threadID,"adminIDs",[])).map(String);}catch(e){}}
 if(!adminIDs.length)return message.reply("⚠️ Admin list আনা গেল না।");
 const td=await threadsData.get(event.threadID).catch(()=>null); const members=(td&&td.members)||[];
 let msg=`👑 Group admin (${adminIDs.length} জন)\n━━━━━━━━━━━━━━`;
 for(let i=0;i<adminIDs.length;i++){const id=adminIDs[i];const m=members.find(x=>String(x.userID)===id);
  const name=(m&&m.name)||await usersData.getName(id).catch(()=>null)||id;
  msg+=`\n${i+1}. ${name}${id===String(api.getCurrentUserID())?" (bot)":""}`;}
 return message.reply(msg);}};
