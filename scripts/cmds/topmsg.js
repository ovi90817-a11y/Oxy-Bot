module.exports={config:{name:"topmsg",version:"1.0",author:"Excited OVI",countDown:5,role:0,category:"box chat",description:{en:"Top message senders in this group"},guide:{en:"{pn} [how many]"}},
onStart:async({message,event,args,threadsData,api})=>{
 const n=Math.min(30,Math.max(1,parseInt(args[0])||10));
 const td=await threadsData.get(event.threadID);const members=td.members||[];
 let participants=[];try{participants=(await api.getThreadInfo(event.threadID)).participantIDs.map(String);}catch(e){}
 const sorted=members.filter(m=>(!participants.length||participants.includes(String(m.userID)))&&(m.count||0)>0).sort((a,b)=>(b.count||0)-(a.count||0)).slice(0,n);
 if(!sorted.length)return message.reply("📊 এখনো message count-এর data নেই।");
 const medals=["🥇","🥈","🥉"];
 let msg=`📊 Top message sender (bot আসার পর থেকে)\n━━━━━━━━━━━━━━`;
 sorted.forEach((m,i)=>{msg+=`\n${medals[i]||(i+1)+"."} ${m.name||m.userID} — ${m.count} message`;});
 return message.reply(msg);}};
