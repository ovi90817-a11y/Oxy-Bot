// Owner only, from anywhere: -stopgroup <threadID> / -startgroup <threadID> / -stopgroup list
const OWNER_ID = "61596098282639";
async function setStopped(globalData, tid, value) {
  let stopped = {};
  try { stopped = await globalData.get("botStoppedThreads", "data", {}) || {}; } catch (_) {}
  if (value) stopped[String(tid)] = true; else delete stopped[String(tid)];
  try { await globalData.get("botStoppedThreads", "data", {}); await globalData.set("botStoppedThreads", stopped, "data"); } catch (_) {}
  global.__stoppedThreads = stopped;
  return stopped;
}
module.exports = {
  config: { name: "stopgroup", aliases: ["offgroup"], version: "1.0", author: "Excited OVI",
    countDown: 3, role: 2, category: "admin",
    description: { en: "Stop bot in a group by threadID, from anywhere (owner only)" },
    guide: { en: "{pn} <threadID> | {pn} list" } },
  onStart: async ({ event, message, args, globalData }) => {
    if (String(event.senderID) !== OWNER_ID) return;
    const arg = String(args?.[0] || "");
    if (arg === "list") {
      let stopped = {};
      try { stopped = await globalData.get("botStoppedThreads", "data", {}) || {}; } catch (_) {}
      const ids = Object.keys(stopped);
      return message.reply(ids.length ? `⏸️ বন্ধ থাকা group:\n${ids.join("\n")}` : "কোনো group বন্ধ নেই।");
    }
    if (!/^\d{6,}$/.test(arg)) return message.reply("এভাবে লিখো: -stopgroup <group-এর threadID>\nGroup-এর ID জানতে ওই group-এ -tid, বা -allbox দিয়ে list দেখো।");
    await setStopped(globalData, arg, true);
    await message.reply(`⏸️ ওই group-এ bot বন্ধ করা হলো।\nচালু করতে: -startgroup ${arg}`);
  }
};
