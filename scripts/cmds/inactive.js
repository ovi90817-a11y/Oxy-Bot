module.exports={config:{name:"inactive",version:"1.0",author:"Excited OVI",countDown:5,role:1,category:"box chat",description:{en:"List inactive members (by message count since bot joined)"},guide:{en:"{pn} [maxMessages] - default 0"}},
onStart:async({message,event,args,threadsData,api})=>{
 const max=isNaN(parseInt(args[0]))?0:parseInt(args[0]);
 const td=await threadsData.get(event.threadID); const members=td.members||[];
 let participants=[]; try{participants=(await api.getThreadInfo(event.threadID)).participantIDs.map(String);}catch(e){}
 const inGroup=members.filter(m=>!participants.length||participants.includes(String(m.userID)));
 const inactive=inGroup.filter(m=>(m.count||0)<=max).sort((a,b)=>(a.count||0)-(b.count||0));
 if(!inactive.length)return message.reply(`✅ ${max} বা তার কম message দেওয়া inactive member নেই। মোট member: ${inGroup.length}`);
 let msg=`😴 Inactive member (${inactive.length} জন, ${max} বা কম message)\n━━━━━━━━━━━━━━`;
 inactive.slice(0,30).forEach((m,i)=>{msg+=`\n${i+1}. ${m.name||m.userID} — ${m.count||0} message`;});
 if(inactive.length>30)msg+=`\n...আরও ${inactive.length-30} জন`;
 msg+=`\n━━━━━━━━━━━━━━\nমোট member: ${inGroup.length} (bot আসার পর থেকে count)`;
 return message.reply(msg);}};
