// Owner only, from anywhere: -startgroup <threadID>
const OWNER_ID = "61596098282639";
module.exports = {
  config: { name: "startgroup", aliases: ["ongroup"], version: "1.0", author: "Excited OVI",
    countDown: 3, role: 2, category: "admin",
    description: { en: "Start bot in a group by threadID, from anywhere (owner only)" },
    guide: { en: "{pn} <threadID>" } },
  onStart: async ({ event, message, args, globalData, api }) => { const _k="botStoppedThreads_"+String(api.getCurrentUserID());
    if (!(String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) return;
    const arg = String(args?.[0] || "");
    if (!/^\d{6,}$/.test(arg)) return message.reply("এভাবে লিখো: -startgroup <group-এর threadID>");
    let stopped = {};
    try { stopped = await globalData.get(_k, "data", {}) || {}; } catch (_) {}
    delete stopped[String(arg)];
    try { await globalData.get(_k, "data", {}); await globalData.set(_k, stopped, "data"); } catch (_) {}
    global.__stoppedThreads = stopped;
    await message.reply("▶️ ওই group-এ bot আবার চালু হলো!");
  }
};
