module.exports={config:{name:"calc",aliases:["calculator"],version:"1.0",author:"Excited OVI",countDown:2,role:0,category:"utility",description:{en:"Calculator"},guide:{en:"{pn} 2+3*4"}},
onStart:async({message,args})=>{
 const expr=(args||[]).join("").replace(/×/g,"*").replace(/÷/g,"/");
 if(!/^[0-9+\-*/().%\s]+$/.test(expr)||!expr)return message.reply("এভাবে লিখো: -calc 2+3*4");
 try{const v=Function(`"use strict";return (${expr})`)();
  if(!Number.isFinite(v))throw 0;
  await message.reply(`🧮 ${expr} = ${Math.round(v*1000000)/1000000}`);}
 catch(e){await message.reply("❌ হিসাবটা ঠিকমতো লিখো।");}
}};
