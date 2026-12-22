module.exports={config:{name:"unban",version:"1.0",author:"Excited OVI",countDown:5,role:1,category:"box chat",description:{en:"Unban a member from this group"},guide:{en:"{pn} @tag | uid | reply"}},
onStart:async({message,event,args,threadsData,usersData})=>{
 let target=null;
 if(Object.keys(event.mentions||{}).length)target=Object.keys(event.mentions)[0];
 else if(event.messageReply&&event.messageReply.senderID)target=event.messageReply.senderID;
 else if(args[0]&&!isNaN(args[0]))target=args[0];
 if(!target)return message.reply("⚠️ যাকে unban করবে তাকে tag করো, বা uid দাও, বা তার message-এ reply করো।");
 const dataBanned=await threadsData.get(event.threadID,"data.banned_ban",[]);
 const idx=dataBanned.findIndex(u=>String(u.id)===String(target));
 if(idx===-1)return message.reply("⚠️ এই ব্যক্তি এই group-এ ban করা নেই।");
 dataBanned.splice(idx,1);
 await threadsData.set(event.threadID,dataBanned,"data.banned_ban");
 const name=await usersData.getName(target).catch(()=>null)||target;
 return message.reply(`✅ ${name} কে unban করা হয়েছে। এখন group-এ আবার যোগ দিতে পারবে।`);}};
