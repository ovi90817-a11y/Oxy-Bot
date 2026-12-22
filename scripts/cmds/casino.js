module.exports={config:{name:"casino",aliases:["roulette"],version:"1.0",author:"Excited OVI",countDown:5,role:0,category:"economy",description:{en:"Casino roulette - bet on red/black/green or a number 0-36"},guide:{en:"{pn} <amount> <red|black|green|0-36>"}},
onStart:async({message,event,args,usersData})=>{
 const bet=parseInt(args[0]);const choice=String(args[1]||"").toLowerCase();
 if(!bet||bet<=0||!choice)return message.reply("🎰 ব্যবহার: -casino <টাকা> <red|black|green|0-36>\nRed/Black জিতলে 2x, Green (0) বা নির্দিষ্ট number জিতলে 14x/36x");
 const isNum=/^\d+$/.test(choice)&&+choice>=0&&+choice<=36;
 if(!["red","black","green"].includes(choice)&&!isNum)return message.reply("🎰 red, black, green অথবা 0-36 এর মধ্যে number দাও।");
 const userData=await usersData.get(event.senderID);
 let balance=(userData&&userData.data&&userData.data.money)!=null?userData.data.money:100;
 if(balance<bet)return message.reply(`❌ টাকা কম! তোমার balance: ${balance}$`);
 const reds=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
 const num=Math.floor(Math.random()*37);
 const color=num===0?"green":reds.includes(num)?"red":"black";
 const emoji=color==="red"?"🔴":color==="black"?"⚫":"🟢";
 let mult=0;
 if(isNum&&+choice===num)mult=36; else if(choice==="green"&&color==="green")mult=14; else if(choice===color)mult=2;
 const win=mult>0; const payout=win?bet*mult:0;
 balance=balance-bet+payout;
 await usersData.set(event.senderID,{money:balance},"data");
 return message.reply(`🎰 CASINO ROULETTE\n━━━━━━━━━━━━━━\n${emoji} বল পড়লো: ${num} (${color})\nতোমার বাজি: ${bet}$ → ${choice}\n${win?`🏆 জিতেছো! +${payout-bet}$ (মোট পেলে ${payout}$)`:`💸 হেরে গেলে! -${bet}$`}\n💰 Balance: ${balance}$`);}};
