module.exports={config:{name:"bigtext",version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"fun",description:{en:"Make text BIG (fullwidth)"},guide:{en:"{pn} <text>"}},
onStart:async({message,args})=>{
 const text=args.join(" ").trim();
 if(!text)return message.reply("🔠 লেখা দাও। যেমন: -bigtext Hello");
 const big=[...text].map(ch=>{const c=ch.charCodeAt(0);if(c===32)return "　";if(c>=33&&c<=126)return String.fromCharCode(c+0xFEE0);return ch;}).join("");
 return message.reply(big);}};
