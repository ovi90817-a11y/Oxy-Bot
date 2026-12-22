const axios=require("axios");const fs=require("fs");const path=require("path");const os=require("os");
module.exports={config:{name:"wallpaper",aliases:["wp"],version:"1.0",author:"Excited OVI",countDown:10,role:0,category:"media",description:{en:"Random SFW wallpaper (Wallhaven)"},guide:{en:"{pn} [keyword] - e.g. {pn} nature"}},
onStart:async({message,args})=>{
 const q=args.join(" ").trim();
 try{
  const {data}=await axios.get("https://wallhaven.cc/api/v1/search",{params:{q:q||undefined,sorting:"random",purity:"100",categories:"110",atleast:"1280x720"},timeout:20000});
  const list=(data&&data.data)||[];
  if(!list.length)return message.reply(`😔 "${q}" দিয়ে wallpaper পাওয়া গেল না। অন্য keyword দাও।`);
  const pick=list[Math.floor(Math.random()*list.length)];
  const file=path.join(os.tmpdir(),`rivo_wp_${Date.now()}.jpg`);
  const res=await axios.get(pick.path,{responseType:"stream",timeout:30000});
  await new Promise((resolve,reject)=>{const w=fs.createWriteStream(file);res.data.pipe(w);w.on("finish",resolve);w.on("error",reject);});
  return message.reply({body:`🖼️ Wallpaper${q?` — ${q}`:""}\n📐 ${pick.resolution}\n🔗 ${pick.url}`,attachment:fs.createReadStream(file)},()=>{try{fs.unlinkSync(file);}catch(e){}});
 }catch(e){return message.reply("😔 এখন wallpaper আনা যাচ্ছে না, একটু পরে আবার চেষ্টা করো।");}}};
