module.exports={config:{name:"banlist",version:"1.0",author:"Excited OVI",countDown:5,role:1,category:"box chat",description:{en:"List banned members of this group"},guide:{en:"{pn} [page]"}},
onStart:async({message,event,args,threadsData,usersData})=>{
 const dataBanned=await threadsData.get(event.threadID,"data.banned_ban",[]);
 if(!dataBanned.length)return message.reply("📑 এই group-এ কেউ ban করা নেই।");
 const td=await threadsData.get(event.threadID); const members=td.members||[];
 const page=Math.max(1,parseInt(args[0])||1); const limit=20;
 const slice=dataBanned.slice((page-1)*limit,page*limit);
 let msg=`📑 Ban list (page ${page}/${Math.ceil(dataBanned.length/limit)}, মোট ${dataBanned.length} জন)\n━━━━━━━━━━━━━━`;
 for(let i=0;i<slice.length;i++){const u=slice[i];const m=members.find(x=>String(x.userID)===String(u.id));const name=(m&&m.name)||await usersData.getName(u.id).catch(()=>null)||u.id;
  msg+=`\n${(page-1)*limit+i+1}. ${name}\n   UID: ${u.id}\n   কারণ: ${u.reason||"-"}\n   সময়: ${u.time||"-"}`;}
 msg+="\n━━━━━━━━━━━━━━\nUnban করতে: -unban @tag";
 return message.reply(msg);}};
