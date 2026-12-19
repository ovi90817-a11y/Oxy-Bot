// Poll: -poll প্রশ্ন | option1 | option2 ; vote by sending number; -poll result
module.exports={config:{name:"poll",version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"group",description:{en:"Group poll"},guide:{en:"{pn} প্রশ্ন | option1 | option2"}},
onStart:async({event,message,args})=>{
 global.__poll??={};const text=(args||[]).join(" ");
 if(/^result$/i.test(text.trim())){const p=global.__poll[event.threadID];
  if(!p)return message.reply("কোনো poll চলছে না।");
  const counts=p.options.map((o,i)=>`${i+1}. ${o} — ${[...p.votes.values()].filter(v=>v===i).length} vote`);
  return message.reply(`📊 ${p.question}\n${counts.join("\n")}`);}
 const parts=text.split("|").map(s=>s.trim()).filter(Boolean);
 if(parts.length<3)return message.reply("এভাবে লিখো: -poll প্রশ্ন | option1 | option2");
 global.__poll[event.threadID]={question:parts[0],options:parts.slice(1,7),votes:new Map()};
 await message.reply(`📊 Poll: ${parts[0]}\n${parts.slice(1,7).map((o,i)=>`${i+1}. ${o}`).join("\n")}\nVote দিতে শুধু নম্বর লিখো। Result: -poll result`);
},
onChat:async({event,message})=>{
 if(global.botStopped)return;const body=String(event.body||"").trim();
 const p=global.__poll?.[event.threadID];if(!p)return;
 const n=parseInt(body,10);if(String(n)!==body||n<1||n>p.options.length)return;
 p.votes.set(String(event.senderID),n-1);
 await message.reply(`✅ Vote গেছে: ${p.options[n-1]}`);
}};
