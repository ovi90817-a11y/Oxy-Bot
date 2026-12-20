// Owner only, from anywhere: -stopgroup <threadID> / -startgroup <threadID> / -stopgroup list
const OWNER_ID = "61596098282639";
async function setStopped(globalData, tid, value, api) { const _k="botStoppedThreads_"+String(api.getCurrentUserID());
  let stopped = {};
  try { stopped = await globalData.get(_k, "data", {}) || {}; } catch (_) {}
  if (value) stopped[String(tid)] = true; else delete stopped[String(tid)];
  try { await globalData.get(_k, "data", {}); await globalData.set(_k, stopped, "data"); } catch (_) {}
  global.__stoppedThreads = stopped;
  return stopped;
}
module.exports = {
  config: { name: "stopgroup", aliases: ["offgroup"], version: "1.0", author: "Excited OVI",
    countDown: 3, role: 2, category: "admin",
    description: { en: "Stop bot in a group by threadID, from anywhere (owner only)" },
    guide: { en: "{pn} <threadID> | {pn} list" } },
  onStart: async ({ event, message, args, globalData, api }) => {
    if (!(String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) return;
    const arg = String(args?.[0] || "");
    if (arg === "list") {
      let stopped = {};
      try { stopped = await globalData.get("botStoppedThreads_"+String(api.getCurrentUserID()), "data", {}) || {}; } catch (_) {}
      const ids = Object.keys(stopped);
      return message.reply(ids.length ? `⏸️ বন্ধ থাকা group:\n${ids.join("\n")}` : "কোনো group বন্ধ নেই।");
    }
    if (!/^\d{6,}$/.test(arg)) return message.reply("এভাবে লিখো: -stopgroup <group-এর threadID>\nGroup-এর ID জানতে ওই group-এ -tid, বা -allbox দিয়ে list দেখো।");
    await setStopped(globalData, arg, true, api);
    await message.reply(`⏸️ ওই group-এ bot বন্ধ করা হলো।\nচালু করতে: -startgroup ${arg}`);
  }
};
