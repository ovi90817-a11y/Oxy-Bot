const styles={
 bold:{a:"𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳",A:"𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙",n:"𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗"},
 italic:{a:"𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧",A:"𝐴𝐵𝐶𝐷𝐸𝐹𝐺𝐻𝐼𝐽𝐾𝐿𝑀𝑁𝑂𝑃𝑄𝑅𝑆𝑇𝑈𝑉𝑊𝑋𝑌𝑍",n:"0123456789"},
 mono:{a:"𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣",A:"𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉",n:"𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿"},
 bubble:{a:"ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ",A:"ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ",n:"⓪①②③④⑤⑥⑦⑧⑨"},
 small:{a:"ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ",A:"ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ",n:"0123456789"}};
function convert(text,style){const s=styles[style];const la=[...s.a],ua=[...s.A],nn=[...s.n];
 return [...text].map(ch=>{if(ch>="a"&&ch<="z")return la[ch.charCodeAt(0)-97];if(ch>="A"&&ch<="Z")return ua[ch.charCodeAt(0)-65];if(ch>="0"&&ch<="9")return nn[ch.charCodeAt(0)-48];return ch;}).join("");}
module.exports={config:{name:"font",aliases:["textpro"],version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"fun",description:{en:"Convert text to fancy fonts"},guide:{en:"{pn} [bold|italic|mono|bubble|small] <text>"}},
onStart:async({message,args})=>{
 if(!args.length)return message.reply("✍️ লেখা দাও। যেমন: -font bold Hello\nStyle: bold, italic, mono, bubble, small (না দিলে সব style দেখাবে)");
 let style=null;let text=args.join(" ");
 if(styles[(args[0]||"").toLowerCase()]){style=args[0].toLowerCase();text=args.slice(1).join(" ");}
 if(!text)return message.reply("✍️ Style-এর পরে লেখা দাও। যেমন: -font bold Hello");
 if(style)return message.reply(convert(text,style));
 let msg="✍️ Fancy font:\n━━━━━━━━━━━━━━";
 for(const k of Object.keys(styles))msg+=`\n${k}: ${convert(text,k)}`;
 return message.reply(msg);}};
