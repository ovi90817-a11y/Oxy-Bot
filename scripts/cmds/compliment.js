const lines=["তোমার হাসি দেখলেই মন ভালো হয়ে যায় 🌸","তুমি group-এর সবচেয়ে প্রিয় মানুষ 💙","তোমার মতো বন্ধু পাওয়া ভাগ্যের ব্যাপার ✨","তুমি থাকলেই group জমে ওঠে 🔥","তোমার মনটা সোনার মতো খাঁটি 💛","তুমি সত্যিই অনেক সুন্দর মনের মানুষ 🌹"];
module.exports={config:{name:"compliment",aliases:["prosongsha"],version:"1.0",author:"Excited OVI",countDown:3,role:0,category:"fun",description:{en:"Sweet compliment"},guide:{en:"{pn} @member"}},
onStart:async({event,message})=>{const m=event.mentions||{};const id=Object.keys(m)[0];const name=id?m[id]:"তুমি";
 await message.reply(`💖 ${name}, ${lines[Math.floor(Math.random()*lines.length)]}`);}};
