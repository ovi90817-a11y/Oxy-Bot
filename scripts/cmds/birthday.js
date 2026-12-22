module.exports={config:{name:"birthday",aliases:["bday"],version:"1.0",author:"Excited OVI",countDown:5,role:0,category:"info",description:{en:"Save your birthday and see days left"},guide:{en:"{pn} DD/MM | {pn} @tag | {pn}"}},
onStart:async({message,event,args,usersData})=>{
 let target=event.senderID;
 if(Object.keys(event.mentions||{}).length)target=Object.keys(event.mentions)[0];
 const m=(args[0]||"").match(/^(\d{1,2})\/(\d{1,2})$/);
 if(m&&target===event.senderID){
  const d=+m[1],mo=+m[2];
  if(d<1||d>31||mo<1||mo>12)return message.reply("🎂 তারিখ ঠিক দাও। যেমন: -birthday 15/08");
  await usersData.set(event.senderID,{birthday:`${String(d).padStart(2,"0")}/${String(mo).padStart(2,"0")}`},"data");
  return message.reply(`🎂 তোমার birthday save হয়েছে: ${String(d).padStart(2,"0")}/${String(mo).padStart(2,"0")}`);
 }
 const ud=await usersData.get(target).catch(()=>null);
 const bd=ud&&ud.data&&ud.data.birthday;
 const name=await usersData.getName(target).catch(()=>null)||"বন্ধু";
 if(!bd)return message.reply(target===event.senderID?"🎂 তোমার birthday save নেই। দাও: -birthday 15/08":`🎂 ${name} এখনো birthday save করেনি।`);
 const [d,mo]=bd.split("/").map(Number);
 const now=new Date();let next=new Date(now.getFullYear(),mo-1,d);
 if(next<new Date(now.getFullYear(),now.getMonth(),now.getDate()))next=new Date(now.getFullYear()+1,mo-1,d);
 const days=Math.round((next-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/86400000);
 return message.reply(days===0?`🎉 আজ ${name}-এর birthday! Happy Birthday! 🎂`:`🎂 ${name}-এর birthday: ${bd}\n⏳ আর ${days} দিন বাকি।`);}};
