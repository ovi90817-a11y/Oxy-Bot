// Blackjack: -bj [bet], then send hit / stand
const draw=()=>Math.min(10,1+Math.floor(Math.random()*13));
const total=h=>{let t=h.reduce((a,b)=>a+b,0);return t;};
module.exports={config:{name:"blackjack",aliases:["bj"],version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"game",description:{en:"Blackjack game"},guide:{en:"{pn} [bet], then hit / stand"}},
onStart:async({event,message,args,usersData})=>{
 global.__bj??={};const key=`${event.threadID}:${event.senderID}`;
 if(global.__bj[key])return message.reply("🃏 তোমার Blackjack চলছে! hit বা stand লিখো।");
 let bet=parseInt(args?.[0]||"10",10);if(!Number.isFinite(bet)||bet<1)bet=10;
 const ud=await usersData.get(event.senderID);let bal=ud?.data?.money??100;
 if(bal<bet)return message.reply(`❌ Balance কম! তোমার balance ${bal}$`);
 bal-=bet;await usersData.set(event.senderID,{data:{...ud.data,money:bal}});
 const g={bet,player:[draw(),draw()],dealer:[draw(),draw()]};global.__bj[key]=g;
 await message.reply(`🃏 Blackjack! Bet ${bet}$\nতোমার card: ${g.player.join(" + ")} = ${total(g.player)}\nDealer: ${g.dealer[0]} + ?\nhit বা stand লিখো।`);
},
onChat:async({event,message,usersData})=>{
 if(global.botStopped)return;const body=String(event.body||"").trim().toLowerCase();
 if(!["hit","stand"].includes(body))return;
 const key=`${event.threadID}:${event.senderID}`;const g=global.__bj?.[key];if(!g)return;
 if(body==="hit"){g.player.push(draw());const t=total(g.player);
  if(t>21){delete global.__bj[key];return message.reply(`💥 Bust! ${g.player.join(" + ")} = ${t}\n${g.bet}$ হারালে।`);}
  return message.reply(`🃏 ${g.player.join(" + ")} = ${t}\nhit বা stand লিখো।`);}
 while(total(g.dealer)<17)g.dealer.push(draw());
 const p=total(g.player),d=total(g.dealer);delete global.__bj[key];
 let win=0,result="";
 if(d>21||p>d){win=g.bet*2;result="🎉 জিতলে!";}
 else if(p===d){win=g.bet;result="🤝 Draw! Bet ফেরত।";}
 else result="😢 হারলে।";
 const ud=await usersData.get(event.senderID);const bal=(ud?.data?.money??100)+win;
 await usersData.set(event.senderID,{data:{...ud.data,money:bal}});
 await message.reply(`🃏 তুমি ${p} | Dealer ${g.dealer.join(" + ")} = ${d}\n${result} Balance ${bal}$`);
}};
