const axios = require("axios");

// Local Bangla quiz (old MahMUD API dead). correct = letter a-d
const BN_QUIZ=[
 {q:"বাংলাদেশের রাজধানী কোনটি?",o:{a:"চট্টগ্রাম",b:"ঢাকা",c:"খুলনা",d:"রাজশাহী"},correct:"b"},
 {q:"বাংলাদেশের জাতীয় ফল কোনটি?",o:{a:"আম",b:"লিচু",c:"কাঁঠাল",d:"কলা"},correct:"c"},
 {q:"পদ্মা নদীর উৎপত্তি কোন নদী থেকে?",o:{a:"গঙ্গা",b:"যমুনা",c:"মেঘনা",d:"ব্রহ্মপুত্র"},correct:"a"},
 {q:"বাংলাদেশ স্বাধীন হয় কোন সালে?",o:{a:"১৯৪৭",b:"১৯৫২",c:"১৯৬৯",d:"১৯৭১"},correct:"d"},
 {q:"বিশ্বের সবচেয়ে বড় মহাসাগর কোনটি?",o:{a:"আটলান্টিক",b:"প্রশান্ত",c:"ভারত",d:"আর্কটিক"},correct:"b"},
 {q:"পানির রাসায়নিক সংকেত কোনটি?",o:{a:"CO2",b:"O2",c:"H2O",d:"NaCl"},correct:"c"},
 {q:"মানুষের শরীরে হাড়ের সংখ্যা কত?",o:{a:"২০৬",b:"২০০",c:"২১০",d:"১৯৬"},correct:"a"},
 {q:"সূর্যের সবচেয়ে কাছের গ্রহ কোনটি?",o:{a:"শুক্র",b:"পৃথিবী",c:"মঙ্গল",d:"বুধ"},correct:"d"},
 {q:"বাংলাদেশের জাতীয় পাখি কোনটি?",o:{a:"কাক",b:"দোয়েল",c:"শালিক",d:"কবুতর"},correct:"b"},
 {q:"কম্পিউটারের জনক কে?",o:{a:"বিল গেটস",b:"অ্যালান টুরিং",c:"চার্লস ব্যাবেজ",d:"স্টিভ জবস"},correct:"c"},
 {q:"১ কিলোমিটার = কত মিটার?",o:{a:"১০০০",b:"১০০",c:"১০০০০",d:"৫০০"},correct:"a"},
 {q:"বাংলা ভাষা আন্দোলন কোন সালে হয়?",o:{a:"১৯৪৮",b:"১৯৫০",c:"১৯৫৪",d:"১৯৫২"},correct:"d"},
 {q:"বিশ্বের দীর্ঘতম নদী কোনটি?",o:{a:"আমাজন",b:"নীল",c:"গঙ্গা",d:"ইয়াংসি"},correct:"b"},
 {q:"ইন্টারনেটের জনক হিসেবে কে পরিচিত?",o:{a:"টিম বার্নার্স-লি",b:"মার্ক জাকারবার্গ",c:"ল্যারি পেজ",d:"ইলন মাস্ক"},correct:"a"},
 {q:"বাংলাদেশের মুদ্রার নাম কী?",o:{a:"রুপি",b:"টাকা",c:"ডলার",d:"পাউন্ড"},correct:"b"}
];
const EN_QUIZ=[
 {q:"What is the capital of Bangladesh?",o:{a:"Chattogram",b:"Dhaka",c:"Khulna",d:"Sylhet"},correct:"b"},
 {q:"Which planet is known as the Red Planet?",o:{a:"Venus",b:"Jupiter",c:"Mars",d:"Saturn"},correct:"c"},
 {q:"What is H2O commonly known as?",o:{a:"Salt",b:"Water",c:"Oxygen",d:"Hydrogen"},correct:"b"},
 {q:"How many continents are there on Earth?",o:{a:"5",b:"6",c:"7",d:"8"},correct:"c"},
 {q:"Which is the largest ocean on Earth?",o:{a:"Atlantic",b:"Indian",c:"Arctic",d:"Pacific"},correct:"d"}
];
const decode=s=>String(s||"").replace(/&quot;/g,'"').replace(/&#039;/g,"'").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&eacute;/g,"é");
const pick=a=>a[Math.floor(Math.random()*a.length)];

async function englishQuiz(){
  // Free no-key live API, verified: Open Trivia DB
  const res=await axios.get("https://opentdb.com/api.php?amount=1&type=multiple",{timeout:10000});
  const r=res.data&&res.data.results&&res.data.results[0];
  if(!r) throw new Error("no quiz");
  const options=[r.correct_answer,...r.incorrect_answers].map(decode);
  for(let i=options.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
  const letters=["a","b","c","d"], o={}; options.forEach((v,i)=>o[letters[i]]=v);
  return {q:decode(r.question),o,correct:letters[options.indexOf(decode(r.correct_answer))]};
}

module.exports = {
 config:{name:"quiz",aliases:["qz"],version:"1.8",author:"Excited OVI",countDown:10,role:0,
  description:{bn:"সাধারণ জ্ঞান কুইজ খেলে কয়েন এবং এক্সপি জিতুন",en:"Play general knowledge quiz to win coins and exp",vi:"Chơi trò chơi đố vui"},
  category:"game",guide:{bn:"   {pn} en: ইংরেজি কুইজ\n   {pn} bn: বাংলা কুইজ",en:"   {pn} en: English quiz\n   {pn} bn: Bangla quiz",vi:"   {pn} en: Câu đố tiếng Anh\n   {pn} bn: Câu đố tiếng Bengal"}},
 langs:{
  bn:{reply:"𝐑𝐞𝐩𝐥𝐲 𝐰𝐢𝐭𝐡 𝐲𝐨𝐮𝐫 𝐚𝐧𝐬𝐰𝐞𝐫. (a/b/c/d অথবা পুরো উত্তর)",correct:"✅ | একদম সঠিক উত্তর বেবি!\n\nতুমি জিতেছো %1 কয়েন এবং %2 এক্সপি।",wrong:"❌ | উত্তরটি ভুল হয়েছে বেবি!\n\nসঠিক উত্তর ছিল: %1",notYour:"× বেবি, এটি তোমার কুইজ নয়! নিজের জন্য শুরু করো। >🐸",error:"😔 দুঃখিত বেবি, এখন কুইজ শুরু করা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"},
  en:{reply:"𝐑𝐞𝐩𝐥𝐲 𝐰𝐢𝐭𝐡 𝐲𝐨𝐮𝐫 𝐚𝐧𝐬𝐰𝐞𝐫. (a/b/c/d or full answer)",correct:"✅ | Correct answer baby!\n\nYou earned %1 coins & %2 exp.",wrong:"❌ | Wrong answer baby!\n\nThe correct answer was: %1",notYour:"𝐓𝐡𝐢𝐬 𝐢𝐬 𝐧𝐨𝐭 𝐲𝐨𝐮𝐫 𝐪𝐮𝐢𝐳 𝐛𝐚𝐛𝐲 >🐸",error:"😔 দুঃখিত বেবি, এখন কুইজ শুরু করা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"},
  vi:{reply:"Trả lời bằng đáp án của bạn đi cưng (a/b/c/d)",correct:"✅ | Đáp án chính xác cưng ơi!\n\nBạn nhận được %1 xu & %2 exp.",wrong:"❌ | Sai rồi cưng ơi!\n\n💡 Đáp án đúng là: %1",notYour:"× Đây không phải câu đố của bạn cưng à! >🐸",error:"😔 দুঃখিত বেবি, এখন কুইজ শুরু করা যাচ্ছে না।"}
 },
 onStart: async function({api,event,args,getLang}){
  try{
    const input=args.join("").toLowerCase();
    const isEn=input==="en"||input==="english";
    let quiz;
    if(isEn){ try{quiz=await englishQuiz();}catch(e){quiz=pick(EN_QUIZ);} }
    else quiz=pick(BN_QUIZ);
    const {q,o,correct}=quiz;
    const msg=`\n╭──✦ ${q}\n├‣ 𝗔) ${o.a}\n├‣ 𝗕) ${o.b}\n├‣ 𝗖) ${o.c}\n├‣ 𝗗) ${o.d}\n╰──────────────────‣\n${getLang("reply")}`;
    return api.sendMessage(msg,event.threadID,(error,info)=>{
      if(error||!info) return;
      if(global.GoatBot&&global.GoatBot.onReply) global.GoatBot.onReply.set(info.messageID,{type:"reply",commandName:this.config.name,author:event.senderID,messageID:info.messageID,correctAnswer:o[correct],correctLetter:correct});
      setTimeout(()=>{try{api.unsendMessage(info.messageID);}catch(e){}},40000);
    },event.messageID);
  }catch(error){ console.error("quiz error:",error.message); return api.sendMessage(getLang("error"),event.threadID,event.messageID); }
 },
 onReply: async function({event,api,Reply,usersData,getLang}){
  const {correctAnswer,correctLetter,author}=Reply;
  if(event.senderID!==author) return api.sendMessage(getLang("notYour"),event.threadID,event.messageID);
  const userReply=event.body.trim().toLowerCase().replace(/[).]/g,"");
  const rewardCoins=500,rewardExp=121;
  try{await api.unsendMessage(Reply.messageID);}catch(e){}
  if(userReply===String(correctAnswer).toLowerCase()||(correctLetter&&userReply===correctLetter)){
    try{ const u=await usersData.get(author);
      await usersData.set(author,{money:(u.money||0)+rewardCoins,exp:(u.exp||0)+rewardExp,data:u.data}); }catch(e){}
    return api.sendMessage(getLang("correct",rewardCoins,rewardExp),event.threadID,event.messageID);
  }
  return api.sendMessage(getLang("wrong",`${(correctLetter||"").toUpperCase()}) ${correctAnswer}`),event.threadID,event.messageID);
 }
};
