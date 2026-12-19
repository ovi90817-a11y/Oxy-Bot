module.exports={config:{name:"passgen",aliases:["password"],version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"utility",description:{en:"Strong password generator"},guide:{en:"{pn} [length]"}},
onStart:async({message,args})=>{
 let len=parseInt(args?.[0]||"16",10);if(!Number.isFinite(len))len=16;len=Math.max(8,Math.min(32,len));
 const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%*";
 let p="";for(let i=0;i<len;i++)p+=chars[Math.floor(Math.random()*chars.length)];
 await message.reply(`🔐 Strong password:\n${p}`);
}};
