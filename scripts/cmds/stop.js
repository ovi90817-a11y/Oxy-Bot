// Owner: -stop stops the bot everywhere.
// Member with oxyaccs in this group: -stop stops the bot in this group only.
const OWNER_ID = "61596098282639";
module.exports = {
  config: { name: "stop", aliases: ["stop2"], version: "2.2", author: "Excited OVI", countDown: 3, role: 0, category: "admin", guide: { en: "{pn}" } },
  onStart: async ({ event, message, globalData, args, api }) => {
    const _bid = String(api.getCurrentUserID());
    const _want2 = /^-stop2\b/i.test((event.body||"").trim());
    if (_want2 !== (_bid === "61597675445340")) return;
    const here = ["here","group","ei"].includes(String(args?.[0]||"").toLowerCase());
    if ((String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER))) && here) {
      let stopped = {};
      try { stopped = await globalData.get("botStoppedThreads_" + _bid, "data", {}) || {}; } catch (_) {}
      stopped[String(event.threadID)] = true;
      try { await globalData.get("botStoppedThreads_" + _bid, "data", {}); await globalData.set("botStoppedThreads_" + _bid, stopped, "data"); } catch (_) {}
      global.__stoppedThreads = stopped;
      return message.reply("⏸️ শুধু এই group-এ bot বন্ধ করা হলো। চালু করতে -start here লিখো।");
    }
    if ((String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) {
      global.botStopped = true; global.__botStoppedLocalAt = Date.now();
      try { const _k="botStopped_"+String(api.getCurrentUserID()); if(!globalData.existsSync?.(_k)) await globalData.create(_k,{data:true}); else await globalData.set(_k,true,"data"); } catch (_) {}
      return message.reply("আমাকে বলতে দাও Ovi, ওরা বেশি বলছে 😤");
    }
    let access = global.__oxyAccess || {};
    try { access = await globalData.get("oxyAccess_" + _bid, "data", {}) || {}; } catch (_) {}
    const allowed = (access[String(event.threadID)] || []).map(String);
    if (!allowed.includes(String(event.senderID)))
      return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    let stopped = {};
    try { stopped = await globalData.get("botStoppedThreads_" + _bid, "data", {}) || {}; } catch (_) {}
    stopped[String(event.threadID)] = true;
    try { await globalData.get("botStoppedThreads_" + _bid, "data", {}); await globalData.set("botStoppedThreads_" + _bid, stopped, "data"); } catch (_) {}
    global.__stoppedThreads = stopped;
    await message.reply("⏸️ এই group-এ bot বন্ধ করা হলো। চালু করতে -start লিখো।");
  }
};
