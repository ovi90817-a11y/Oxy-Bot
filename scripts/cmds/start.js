// Owner: -start starts the bot everywhere.
// Member with oxyaccs in this group: -start starts the bot in this group only.
const OWNER_ID = "61596098282639";
async function hasAccess(event, globalData, api) {
  let access = global.__oxyAccess || {};
  try { access = await globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}) || {}; } catch (_) {}
  return (access[String(event.threadID)] || []).map(String).includes(String(event.senderID));
}
async function setThreadStopped(event, globalData, value, api) {
  let stopped = {};
  try { stopped = await globalData.get("botStoppedThreads_" + String(api.getCurrentUserID()), "data", {}) || {}; } catch (_) {}
  if (value) stopped[String(event.threadID)] = true; else delete stopped[String(event.threadID)];
  try { await globalData.get("botStoppedThreads_" + String(api.getCurrentUserID()), "data", {}); await globalData.set("botStoppedThreads_" + String(api.getCurrentUserID()), stopped, "data"); } catch (_) {}
  global.__stoppedThreads = stopped;
}
module.exports = {
  config: { name: "start", aliases: ["start2"], version: "2.2", author: "Excited OVI", countDown: 3, role: 0, category: "admin", guide: { en: "{pn}" } },
  onStart: async ({ event, message, globalData, args, api }) => {
    const _want2 = /^-start2\b/i.test((event.body||"").trim());
    if (_want2 !== (String(api.getCurrentUserID()) === "61597675445340")) return;
    const here = ["here","group","ei"].includes(String(args?.[0]||"").toLowerCase());
    if ((String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER))) && here) {
      await setThreadStopped(event, globalData, false, api);
      return message.reply("▶️ এই group-এ bot আবার চালু হলো!");
    }
    if ((String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) {
      global.botStopped = false; global.__botStoppedLocalAt = Date.now();
      try { const _k="botStopped_"+String(api.getCurrentUserID()); if(!globalData.existsSync?.(_k)) await globalData.create(_k,{data:false}); else await globalData.set(_k,false,"data"); } catch (_) {}
      await setThreadStopped(event, globalData, false, api);
      return message.reply("▶️ Bot আবার চালু হলো!");
    }
    if (!(await hasAccess(event, globalData, api)))
      return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    await setThreadStopped(event, globalData, false, api);
    await message.reply("▶️ এই group-এ bot আবার চালু হলো!");
  },
  // Bare "stop"/"start" (no prefix): owner = everywhere, oxyaccs member = this group.
  onChat: async ({ event, message, globalData, api }) => {
    const body = (event.body || "").trim().toLowerCase();
    if (!["stop","start","stop2","start2"].includes(body)) return;
    const _want2 = body.endsWith("2");
    if (_want2 !== (String(api.getCurrentUserID()) === "61597675445340")) return;
    if ((String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) {
      if (body.startsWith("stop") && !global.botStopped) {
        global.botStopped = true; global.__botStoppedLocalAt = Date.now();
        try { const _k="botStopped_"+String(api.getCurrentUserID()); if(!globalData.existsSync?.(_k)) await globalData.create(_k,{data:true}); else await globalData.set(_k,true,"data"); } catch (_) {}
        await message.reply("আমাকে বলতে দাও Ovi, ওরা বেশি বলছে 😤");
      } else if (body.startsWith("start") && global.botStopped) {
        global.botStopped = false; global.__botStoppedLocalAt = Date.now();
        try { const _k="botStopped_"+String(api.getCurrentUserID()); if(!globalData.existsSync?.(_k)) await globalData.create(_k,{data:false}); else await globalData.set(_k,false,"data"); } catch (_) {}
        await message.reply("▶️ Bot আবার চালু হলো!");
      }
      return;
    }
    if (!(await hasAccess(event, globalData, api))) return;
    if (body.startsWith("stop")) {
      await setThreadStopped(event, globalData, true, api);
      await message.reply("⏸️ এই group-এ bot বন্ধ করা হলো। চালু করতে -start লিখো।");
    } else {
      await setThreadStopped(event, globalData, false, api);
      await message.reply("▶️ এই group-এ bot আবার চালু হলো!");
    }
  }
};
