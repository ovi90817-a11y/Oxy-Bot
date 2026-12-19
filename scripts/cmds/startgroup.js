// Owner only, from anywhere: -startgroup <threadID>
const OWNER_ID = "61596098282639";
module.exports = {
  config: { name: "startgroup", aliases: ["ongroup"], version: "1.0", author: "Excited OVI",
    countDown: 3, role: 2, category: "admin",
    description: { en: "Start bot in a group by threadID, from anywhere (owner only)" },
    guide: { en: "{pn} <threadID>" } },
  onStart: async ({ event, message, args, globalData }) => {
    if (String(event.senderID) !== OWNER_ID) return;
    const arg = String(args?.[0] || "");
    if (!/^\d{6,}$/.test(arg)) return message.reply("এভাবে লিখো: -startgroup <group-এর threadID>");
    let stopped = {};
    try { stopped = await globalData.get("botStoppedThreads", "data", {}) || {}; } catch (_) {}
    delete stopped[String(arg)];
    try { await globalData.get("botStoppedThreads", "data", {}); await globalData.set("botStoppedThreads", stopped, "data"); } catch (_) {}
    global.__stoppedThreads = stopped;
    await message.reply("▶️ ওই group-এ bot আবার চালু হলো!");
  }
};
