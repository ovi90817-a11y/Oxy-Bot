const axios=require("axios");
module.exports={config:{name:"google",aliases:["search"],version:"1.0",author:"Excited OVI",countDown:5,role:0,category:"info",description:{en:"Search the web (DuckDuckGo + Wikipedia)"},guide:{en:"{pn} <query>"}},
onStart:async({message,args})=>{
 const q=args.join(" ").trim();
 if(!q)return message.reply("🔎 কী search করবে লেখো। যেমন: -google Bangladesh");
 try{
  let msg=`🔎 Search: ${q}\n━━━━━━━━━━━━━━`;
  let found=false;
  try{const {data}=await axios.get("https://api.duckduckgo.com/",{params:{q,format:"json",no_html:1,skip_disambig:1},timeout:15000,headers:{"User-Agent":"Mozilla/5.0"}});
   if(data.AbstractText){msg+=`\n${data.AbstractText}`;if(data.AbstractURL)msg+=`\n🔗 ${data.AbstractURL}`;found=true;}
   const topics=(data.RelatedTopics||[]).filter(t=>t.Text&&t.FirstURL).slice(0,4);
   if(topics.length){msg+="\n\n📌 সম্পর্কিত:";topics.forEach(t=>{msg+=`\n• ${t.Text.slice(0,120)}\n  ${t.FirstURL}`;});found=true;}
  }catch(e){}
  if(!found){
   const {data}=await axios.get("https://en.wikipedia.org/w/api.php",{params:{action:"opensearch",search:q,limit:5,namespace:0,format:"json"},timeout:15000,headers:{"User-Agent":"JUICE-Bot/1.0"}});
   const titles=data[1]||[],descs=data[2]||[],urls=data[3]||[];
   if(titles.length){titles.forEach((t,i)=>{msg+=`\n• ${t}${descs[i]?` — ${descs[i].slice(0,100)}`:""}\n  ${urls[i]}`;});found=true;}
  }
  if(!found)msg+=`\n😔 সরাসরি উত্তর পাওয়া গেল না।\n🔗 https://www.google.com/search?q=${encodeURIComponent(q)}`;
  return message.reply(msg);
 }catch(e){return message.reply(`😔 Search করা গেল না।\n🔗 https://www.google.com/search?q=${encodeURIComponent(q)}`);}}};
