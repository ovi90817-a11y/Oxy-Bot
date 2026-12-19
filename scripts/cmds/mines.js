// Mines: -mines [bet], pick numbers 1-25, send u to cash out. 3 mines hidden.
module.exports={config:{name:"mines",version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"game",description:{en:"Mines gambling game"},guide:{en:"{pn} [bet], then 1-25, u = cashout"}},
onStart:async({event,message,args,usersData})=>{
 global.__mines??={};const key=`${event.threadID}:${event.senderID}`;
 if(global.__mines[key])return message.reply("💣 তোমার Mines চলছে! 1-25 এর মধ্যে নম্বর লিখো, u = cashout।");
 let bet=parseInt(args?.[0]||"10",10);if(!Number.isFinite(bet)||bet<1)bet=10;
 const ud=await usersData.get(event.senderID);let bal=ud?.data?.money??100;
 if(bal<bet)return message.reply(`❌ Balance কম! তোমার balance ${bal}$`);
 bal-=bet;await usersData.set(event.senderID,{data:{...ud.data,money:bal}});
 const mines=new Set();while(mines.size<3)mines.add(1+Math.floor(Math.random()*25));
 global.__mines[key]={bet,mines,picked:new Set(),mult:1};
 await message.reply(`💣 Mines! Bet ${bet}$\n25টা ঘরে 3টা mine লুকানো।\n1-25 নম্বর লিখো, থামতে u লিখো।`);
},
onChat:async({event,message,usersData})=>{
 if(global.botStopped)return;const body=String(event.body||"").trim().toLowerCase();
 const key=`${event.threadID}:${event.senderID}`;const g=global.__mines?.[key];if(!g)return;
 if(body==="u"){delete global.__mines[key];const win=Math.floor(g.bet*g.mult);
  const ud=await usersData.get(event.senderID);const bal=(ud?.data?.money??100)+win;
  await usersData.set(event.senderID,{data:{...ud.data,money:bal}});
  return message.reply(`✅ Cashout ${g.mult.toFixed(2)}x! জিতলে ${win}$ 💰 Balance ${bal}$`);}
 const n=parseInt(body,10);if(!Number.isFinite(n)||n<1||n>25||String(n)!==body)return;
 if(g.picked.has(n))return message.reply("ওই ঘর আগেই খুলেছো, অন্য নম্বর দাও।");
 if(g.mines.has(n)){delete global.__mines[key];return message.reply(`💥 Boom! ${n} নম্বরে mine ছিল। ${g.bet}$ হারালে।`);}
 g.picked.add(n);g.mult*=1.25;
 await message.reply(`💎 Safe! ${n} নম্বর ঠিক। এখন ${g.mult.toFixed(2)}x\nআরো নম্বর দাও, বা u লিখে cashout করো।`);
}};
