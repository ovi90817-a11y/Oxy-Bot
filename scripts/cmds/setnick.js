// Owner mentions a member and writes a name -> bot sets that member's
// nickname in the format: ⎯͢⎯  𝐍𝐚 ፝֟፝𝐦𝐞🎀
// Examples: "@Aurora Rae Riya"   or   "-setnick @Aurora Rae Riya"
const OWNER_ID = "61596098282639";
const BOT_ID = "61597787847467";

async function run(ctx) {
  const { event, api, message, globalData } = ctx;
  const { threadID, senderID } = event;
  if (global.botStopped) return;
  if (!(String(senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(senderID) === String(process.env.BOT_EXTRA_OWNER)))) {
    let access = global.__oxyAccess || {};
    try { access = await globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}) || {}; } catch (_) {}
    if (!(access[String(threadID)] || []).map(String).includes(String(senderID))) return;
  }

  const mentions = event.mentions || {};
  const currentBotID = String(api.getCurrentUserID());
  const targetID = Object.keys(mentions).find(id =>
    String(id) !== BOT_ID && String(id) !== currentBotID && String(id) !== OWNER_ID
    && !(process.env.BOT_EXTRA_OWNER && String(id) === String(process.env.BOT_EXTRA_OWNER)));
  if (!targetID) return;

  let text = String(event.body || "");
  // Other commands (-uid @member etc.) must not set a nickname.
  if (/^-/.test(text.trim()) && !/^-setnick\b/i.test(text.trim())) return;
  text = text.replace(/^-setnick\b/i, " ");
  for (const name of Object.values(mentions)) {
    text = text.split("@" + name).join(" ").split(name).join(" ");
  }
  let nickName = text.trim().replace(/\s+/g, " ");
  // "@member Mahim nickname" -> nickname is Mahim.
  // "@member nickname" -> use the member's own name.
  nickName = nickName.replace(/\s*\b(nickname|nick)\b\s*$/i, "").trim();
  // Mention + emoji only ("@member 🙂") is a greeting, not a nickname.
  if (nickName && !/[\p{L}\p{N}]/u.test(nickName)) return;
  if (!nickName) nickName = mentions[targetID] || "";
  if (!nickName || /^welcome$/i.test(nickName)) return;

  global.__setNickSeen ??= new Set();
  const key = `${threadID}:${event.messageID || ""}`;
  if (event.messageID) {
    if (global.__setNickSeen.has(key)) return;
    global.__setNickSeen.add(key);
    if (global.__setNickSeen.size > 500) global.__setNickSeen.clear();
  }

  const { formatNickname } = require("../events/welcome.js");
  const formatted = formatNickname(nickName);
  try {
    const ok = await Promise.race([
      Promise.resolve(api.changeNickname(formatted, threadID, String(targetID))).then(() => true),
      new Promise(res => setTimeout(() => res(false), 15000))
    ]);
    if (!ok) throw new Error("changeNickname timeout");
    await message.reply(`✅ Nickname set: ${formatted}`);
  } catch (err) {
    console.error("[SETNICK] Error:", err);
    try { await message.reply("❌ Nickname set করা যায়নি।"); } catch (_) {}
  }
}

module.exports = {
  config: {
    name: "setnick",
    version: "1.7",
    author: "Excited OVI",
    countDown: 3,
    role: 0,
    category: "admin",
    description: { en: "Mention a member and write a name to set their nickname (owner only)" },
    guide: { en: "Chat e lekho: @member Name\nOr {pn} @member Name" }
  },

  onStart: async (ctx) => {
    if (ctx.event.isGroup === false) return;
    await run(ctx);
  },

  // Mentioning a member in chat no longer changes nicknames.
  // Nicknames change only via -fixnick (everyone) or -setnick @member Name.
  onChat: async () => {}
};
