const axios = require("axios");
const defaultEmojiTranslate = "🌐";
module.exports = {
  config: {
    name: "translate", aliases: ["trans"], version: "2.0", author: "Excited OVI",
    countDown: 3, role: 0,
    description: { en: "Translate text to desired language (default Bangla)" },
    category: "utility",
    guide: { en: "{pn} <text> — Bangla-তে translate\n{pn} <text> -> en — English-এ\nReply করে {pn} দিলে ওই message translate হবে" }
  },
  langs: {
    en: {
      translateTo: "🌐 Translate from %1 to %2",
      invalidArgument: "❌ on অথবা off দাও",
      turnOnTransWhenReaction: `✅ Reaction দিয়ে translate চালু। যেকোনো message-এ "${defaultEmojiTranslate}" reaction দিলে translate হবে।`,
      turnOffTransWhenReaction: "✅ Reaction translate বন্ধ।",
      inputEmoji: "🌀 এই message-এ reaction দিয়ে emoji set করো",
      emojiSet: "✅ Translate emoji set: %1"
    }
  },
  onStart: async function ({ message, event, args, threadsData, getLang, commandName }) {
    try {
      if (["-r", "-react", "-reaction"].includes(args[0])) {
        if (args[1] == "set") {
          return message.reply(getLang("inputEmoji"), (err, info) => {
            if (info) global.GoatBot.onReaction.set(info.messageID, {
              type: "setEmoji", commandName, messageID: info.messageID, authorID: event.senderID
            });
          });
        }
        const isEnable = args[1] == "on" ? true : args[1] == "off" ? false : null;
        if (isEnable == null) return message.reply(getLang("invalidArgument"));
        await threadsData.set(event.threadID, isEnable, "data.translate.autoTranslateWhenReaction");
        return message.reply(isEnable ? getLang("turnOnTransWhenReaction") : getLang("turnOffTransWhenReaction"));
      }
      let content = "";
      let langCodeTrans = "bn"; // default Bangla
      const raw = args.join(" ").trim();
      const sep = raw.match(/^(.*?)\s*(?:->|=>)\s*([a-zA-Z-]{2,5})\s*$/);
      if (event.messageReply && event.messageReply.body) {
        content = event.messageReply.body;
        if (sep) langCodeTrans = sep[2].toLowerCase();
        else if (/^[a-zA-Z-]{2,5}$/.test(raw)) langCodeTrans = raw.toLowerCase();
      } else if (sep) {
        content = sep[1].trim();
        langCodeTrans = sep[2].toLowerCase();
      } else {
        content = raw;
      }
      if (!content) return message.reply("❌ Text দাও। Example: translate hello world\nঅথবা: translate আমি ভালো আছি -> en");
      const { text, lang } = await translateText(content, langCodeTrans);
      return message.reply(`${text}\n\n🌐 ${lang} → ${langCodeTrans}`);
    } catch (err) {
      console.error("translate error:", err.message);
      return message.reply("❌ Translate করা যায়নি, আবার চেষ্টা করো।");
    }
  },
  onChat: async ({ event, threadsData }) => {
    try {
      if (!event.body) return;
      if (!await threadsData.get(event.threadID, "data.translate.autoTranslateWhenReaction")) return;
      global.GoatBot.onReaction.set(event.messageID, {
        commandName: "translate", messageID: event.messageID, body: event.body, type: "translate"
      });
    } catch (e) {}
  },
  onReaction: async ({ message, Reaction, event, threadsData, getLang }) => {
    try {
      if (Reaction.type == "setEmoji") {
        if (event.userID != Reaction.authorID || !event.reaction) return;
        await threadsData.set(event.threadID, event.reaction, "data.translate.emojiTranslate");
        return message.reply(getLang("emojiSet", event.reaction), () => message.unsend(Reaction.messageID));
      }
      if (Reaction.type == "translate") {
        const emojiTrans = await threadsData.get(event.threadID, "data.translate.emojiTranslate") || defaultEmojiTranslate;
        if (event.reaction == emojiTrans && Reaction.body) {
          const { text, lang } = await translateText(Reaction.body, "bn");
          return message.reply(`${text}\n\n🌐 ${lang} → bn`);
        }
      }
    } catch (err) { console.error("translate reaction:", err.message); }
  }
};
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36" };
function detectLang(text) { return /[\u0980-\u09FF]/.test(text) ? "bn" : "en"; }
async function tryGoogle(host, text, langCode) {
  const res = await axios.get(`https://${host}/translate_a/single`, {
    params: { client: "gtx", sl: "auto", tl: langCode, dt: "t", q: text },
    timeout: 10000, headers: UA
  });
  const parts = (res.data && res.data[0]) || [];
  const out = parts.map(i => i && i[0]).filter(Boolean).join("");
  if (!out) throw new Error("empty");
  return { text: out, lang: (res.data && res.data[2]) || "auto" };
}
async function tryMyMemory(text, langCode) {
  const src = detectLang(text);
  if (src === langCode) return { text, lang: src };
  const res = await axios.get("https://api.mymemory.translated.net/get", {
    params: { q: text.slice(0, 450), langpair: `${src}|${langCode}` }, timeout: 10000, headers: UA
  });
  const out = res.data && res.data.responseData && res.data.responseData.translatedText;
  if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error("mymemory quota");
  return { text: out, lang: src };
}
async function tryLibre(host, text, langCode) {
  const res = await axios.post(`https://${host}/translate`,
    { q: text, source: "auto", target: langCode, format: "text" },
    { timeout: 10000, headers: { ...UA, "Content-Type": "application/json" } });
  const out = res.data && res.data.translatedText;
  if (!out) throw new Error("empty");
  return { text: out, lang: (res.data.detectedLanguage && res.data.detectedLanguage.language) || "auto" };
}

// Offline dictionary fallback (works even if all APIs blocked on Render)
const DICT_EN_BN = {
 "hello":"হ্যালো","hi":"হাই","hey":"এই","world":"বিশ্ব","good":"ভালো","morning":"সকাল","night":"রাত","evening":"সন্ধ্যা","afternoon":"দুপুর",
 "how":"কেমন","are":"আছো","you":"তুমি","i":"আমি","am":"আছি","fine":"ভালো","thank":"ধন্যবাদ","thanks":"ধন্যবাদ","please":"দয়া করে",
 "love":"ভালোবাসা","friend":"বন্ধু","brother":"ভাই","sister":"বোন","mother":"মা","father":"বাবা","home":"বাড়ি","school":"স্কুল",
 "food":"খাবার","water":"পানি","money":"টাকা","time":"সময়","day":"দিন","today":"আজ","tomorrow":"আগামীকাল","yesterday":"গতকাল",
 "yes":"হ্যাঁ","no":"না","ok":"ঠিক আছে","okay":"ঠিক আছে","sorry":"দুঃখিত","welcome":"স্বাগতম","bye":"বিদায়","goodbye":"বিদায়",
 "what":"কি","where":"কোথায়","when":"কখন","why":"কেন","who":"কে","name":"নাম","my":"আমার","your":"তোমার","his":"তার","her":"তার",
 "beautiful":"সুন্দর","happy":"খুশি","sad":"দুঃখী","big":"বড়","small":"ছোট","new":"নতুন","old":"পুরনো","hot":"গরম","cold":"ঠান্ডা",
 "eat":"খাওয়া","drink":"পান করা","go":"যাওয়া","come":"আসা","see":"দেখা","know":"জানা","want":"চাই","need":"দরকার","help":"সাহায্য",
 "cat":"বিড়াল","dog":"কুকুর","bird":"পাখি","fish":"মাছ","flower":"ফুল","sun":"সূর্য","moon":"চাঁদ","star":"তারা","rain":"বৃষ্টি",
 "king":"রাজা","queen":"রানী","man":"মানুষ","woman":"মহিলা","boy":"ছেলে","girl":"মেয়ে","child":"শিশু","people":"মানুষজন",
 "very":"খুব","much":"অনেক","little":"অল্প","more":"আরও","now":"এখন","later":"পরে","always":"সবসময়","never":"কখনো না",
 "one":"এক","two":"দুই","three":"তিন","four":"চার","five":"পাঁচ","six":"ছয়","seven":"সাত","eight":"আট","nine":"নয়","ten":"দশ",
 "red":"লাল","green":"সবুজ","blue":"নীল","black":"কালো","white":"সাদা","yellow":"হলুদ",
 "happy birthday":"শুভ জন্মদিন","good morning":"শুভ সকাল","good night":"শুভ রাত্রি","how are you":"কেমন আছো","i am fine":"আমি ভালো আছি",
 "thank you":"ধন্যবাদ","i love you":"আমি তোমাকে ভালোবাসি","what is your name":"তোমার নাম কি","my name is":"আমার নাম",
 "see you later":"পরে দেখা হবে","take care":"যত্ন নিও","best of luck":"শুভকামনা","congratulations":"অভিনন্দন"
};
const DICT_BN_EN = {};
for (const [k,v] of Object.entries(DICT_EN_BN)) if (!DICT_BN_EN[v]) DICT_BN_EN[v]=k;
function offlineTranslate(text, langCode) {
  const src = detectLang(text);
  if (src === langCode) return { text, lang: src };
  const dict = (src === "en" && langCode === "bn") ? DICT_EN_BN
             : (src === "bn" && langCode === "en") ? DICT_BN_EN : null;
  if (!dict) return null;
  const clean = text.trim().toLowerCase().replace(/[.!?]+$/,"");
  if (dict[clean]) return { text: dict[clean], lang: src };
  // phrase then word-by-word; require at least half words known
  const words = clean.split(/\s+/);
  let known = 0;
  const out = words.map(w => { const v = dict[w.replace(/[^a-z\u0980-\u09FF]/g,"")]; if (v) known++; return v || w; });
  if (words.length && known / words.length >= 0.5) return { text: out.join(" "), lang: src };
  return null;
}
async function tryLingva(host, text, langCode) {
  const res = await axios.get(`https://${host}/api/v1/auto/${langCode}/${encodeURIComponent(text.slice(0,450))}`, { timeout: 8000, headers: UA });
  const out = res.data && res.data.translation;
  if (!out) throw new Error("empty");
  return { text: out, lang: "auto" };
}
async function trySimply(text, langCode) {
  const res = await axios.get("https://simplytranslate.org/api/translate/", { params:{engine:"google",from:"auto",to:langCode,text:text.slice(0,450)}, timeout:8000, headers:UA });
  const out = res.data && res.data.translated_text;
  if (!out) throw new Error("empty");
  return { text: out, lang: "auto" };
}

async function translateText(text, langCode) {
  const offFirst = offlineTranslate(text, langCode);
  // exact dictionary hit for short common text: return instantly, no API needed
  if (offFirst && text.trim().split(/\s+/).length <= 4) return offFirst;
  const attempts = [
    () => tryGoogle("translate.googleapis.com", text, langCode),
    () => tryGoogle("translate.google.com", text, langCode),
    () => tryMyMemory(text, langCode),
    () => tryLibre("libretranslate.com", text, langCode),
    () => tryLibre("translate.argosopentech.com", text, langCode),
    () => tryLibre("libretranslate.de", text, langCode),
    () => tryLingva("lingva.ml", text, langCode),
    () => tryLingva("translate.plausibility.cloud", text, langCode),
    () => trySimply(text, langCode)
  ];
  // race all providers in parallel so one blocked/slow API doesn't stall the reply
  try { return await Promise.any(attempts.map(fn => fn())); }
  catch (e) { console.error("translate all APIs failed"); }
  if (offFirst) return offFirst;
  throw new Error("all translate APIs failed");
}
