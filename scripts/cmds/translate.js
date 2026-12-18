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
async function translateText(text, langCode) {
  const res = await axios.get("https://translate.googleapis.com/translate_a/single", {
    params: { client: "gtx", sl: "auto", tl: langCode, dt: "t", q: text },
    timeout: 20000
  });
  const parts = (res.data && res.data[0]) || [];
  return { text: parts.map(i => i && i[0]).filter(Boolean).join(""), lang: (res.data && res.data[2]) || "auto" };
}
