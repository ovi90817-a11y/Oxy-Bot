const fs = require("fs");
const _arPath = __dirname + "/cache/autoreact.json";
try { global.__autoReactOff = JSON.parse(fs.readFileSync(_arPath)).off === true; } catch (e) {}
function _arSave() { try { fs.writeFileSync(_arPath, JSON.stringify({ off: !!global.__autoReactOff })); } catch (e) {} }

module.exports = {
  config: {
    name: "autoreact",
    version: "4.4.0",
    author: "MOHAMMAD AKASH",
    role: 0,
    category: "system",
    shortDescription: "Auto react (emoji + text)",
    longDescription: "Stable auto reaction without silent API fail"
  },

  onStart: async function ({ message, args, event }) {
    const arg = (args && args[0] || "").toLowerCase();
    if (arg === "off" || arg === "on") {
      if (event.senderID !== "61596098282639") return message.reply("⛔ শুধু মালিক Excited OVI autoreact on/off করতে পারবে।");
      global.__autoReactOff = arg === "off"; _arSave();
      return message.reply(arg === "off" ? "🔇 Autoreact বন্ধ হলো। চালু করতে -autoreact on লেখো।" : "🔊 Autoreact চালু হলো। বন্ধ করতে -autoreact off লেখো।");
    }
    return message.reply(global.__autoReactOff
      ? "ℹ️ Autoreact এখন বন্ধ আছে। চালু করতে -autoreact on লেখো।"
      : "ℹ️ Autoreact চালু আছে। Message-এর ধরন বুঝে bot নিজে reaction দেবে 😆❤️😢 বন্ধ করতে -autoreact off লেখো।");
  },

  onChat: async function ({ api, event }) {
    try {
      if (global.__autoReactOff || global.botStopped) return;
      const { messageID, body, senderID, threadID } = event;
      if (!messageID || !body) return;

      // ❌ নিজের / বটের মেসেজে রিয়েক্ট না
      if (senderID === api.getCurrentUserID()) return;

      // ❌ হালকা cooldown (2.5s)
      global.__autoReactCooldown ??= {};
      if (
        global.__autoReactCooldown[threadID] &&
        Date.now() - global.__autoReactCooldown[threadID] < 2500
      ) return;

      global.__autoReactCooldown[threadID] = Date.now();

      const text = body.toLowerCase();
      let react = null;

      // ==========================
      // Emoji Categories
      // ==========================
      const categories = [
        { e: ["😂","🤣","😆","😄","😁"], r: "😆" },
        { e: ["😭","😢","🥺","💔"], r: "😢" },
        { e: ["❤️","💖","💘","🥰","😍"], r: "❤️" },
        { e: ["😡","🤬"], r: "😡" },
        { e: ["😮","😱","😲"], r: "😮" },
        { e: ["😎","🔥","💯"], r: "😎" },
        { e: ["👍","👌","🙏"], r: "👍" },
        { e: ["🎉","🥳"], r: "🎉" }
      ];

      // ==========================
      // Text Triggers
      // ==========================
      const texts = [
        { k: ["haha","lol","moja","xd"], r: "😆" },
        { k: ["sad","kharap","mon kharap","cry"], r: "😢" },
        { k: ["love","valobasi","miss"], r: "❤️" },
        { k: ["rag","angry","rage"], r: "😡" },
        { k: ["wow","omg"], r: "😮" },
        { k: ["ok","yes","okay","hmm"], r: "👍" }
      ];

      // ==========================
      // Emoji check first
      // ==========================
      for (const c of categories) {
        if (c.e.some(x => text.includes(x))) {
          react = c.r;
          break;
        }
      }

      // ==========================
      // Text check
      // ==========================
      if (!react) {
        for (const t of texts) {
          if (t.k.some(x => text.includes(x))) {
            react = t.r;
            break;
          }
        }
      }

      // ❌ কিছু না মিললে রিয়েক্ট না
      if (!react) return;

      // ⏱ Human-like delay
      await new Promise(r => setTimeout(r, 800));

      // ✅ FINAL FIX — NO callback, NO true
      api.setMessageReaction(react, messageID);

    } catch (e) {}
  }
};
