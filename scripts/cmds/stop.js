// Owner: -stop stops the bot everywhere.
// Member with oxyaccs in this group: -stop stops the bot in this group only.
const OWNER_ID = "61596098282639";

// Every await below is timeout-bounded: a hung DB/send must never leave
// -stop (or the -start that follows it) silent.
function callTimeout(fn, ms, fallback) {
  let timer;
  return Promise.race([
    Promise.resolve().then(fn).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}
const isOwner = (event) => String(event.senderID) === OWNER_ID
  || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER));

// Reply that always tries: direct send (known success/failure), one retry
// without reply-to if the first attempt fails or times out.
async function replyAlways(event, message, api, text) {
  if (api && typeof api.sendMessage === "function") {
    const ok = await callTimeout(async () => {
      await api.sendMessage(text, event.threadID, undefined, event.messageID);
      return true;
    }, 12000, false);
    if (ok) return true;
    return callTimeout(async () => {
      await api.sendMessage(text, event.threadID);
      return true;
    }, 12000, false);
  }
  return callTimeout(async () => { await message.reply(text); return true; }, 12000, false);
}

// Persist the global stopped flag (DB copy for other instances/restarts).
// On failure it retries in the background, unless a newer start/stop
// superseded this one, so a stale retry can never flip the state back.
async function persistGlobalStopped(globalData, api, value) {
  const token = (global.__botStoppedPersistToken = (global.__botStoppedPersistToken || 0) + 1);
  const key = "botStopped_" + String(api.getCurrentUserID());
  const attempt = () => callTimeout(async () => {
    if (globalData.existsSync && !globalData.existsSync(key))
      await globalData.create(key, { data: value });
    else
      await globalData.set(key, value, "data");
    return true;
  }, 3000, false);
  if (await attempt()) return true;
  let tries = 0;
  const retry = () => {
    if (global.__botStoppedPersistToken !== token || ++tries > 10) return;
    attempt().then(ok => {
      if (!ok && global.__botStoppedPersistToken === token) {
        const t = setTimeout(retry, 10000);
        if (t.unref) t.unref();
      }
    }).catch(() => {});
  };
  const t = setTimeout(retry, 5000);
  if (t.unref) t.unref();
  return false;
}

function setGlobalStopped(value) {
  global.botStopped = value;
  global.__botStoppedLocalAt = Date.now();
  global.__botStoppedLocalValue = value;
}

async function setThreadStopped(event, globalData, value, api) {
  const key = "botStoppedThreads_" + String(api.getCurrentUserID());
  const fromDb = await callTimeout(() => globalData.get(key, "data", {}), 2000, null);
  const stopped = (fromDb && typeof fromDb === "object" && !Array.isArray(fromDb))
    ? fromDb
    : { ...(global.__stoppedThreads || {}) };
  if (value) stopped[String(event.threadID)] = true; else delete stopped[String(event.threadID)];
  global.__stoppedThreads = stopped;
  global.__stoppedThreadsLocalAt = Date.now();
  const token = (global.__stoppedThreadsPersistToken = (global.__stoppedThreadsPersistToken || 0) + 1);
  const attempt = () => callTimeout(async () => {
    await globalData.get(key, "data", {});
    await globalData.set(key, global.__stoppedThreads, "data");
    return true;
  }, 3000, false);
  if (await attempt()) return true;
  let tries = 0;
  const retry = () => {
    if (global.__stoppedThreadsPersistToken !== token || ++tries > 10) return;
    attempt().then(ok => {
      if (!ok && global.__stoppedThreadsPersistToken === token) {
        const t = setTimeout(retry, 10000);
        if (t.unref) t.unref();
      }
    }).catch(() => {});
  };
  const t = setTimeout(retry, 5000);
  if (t.unref) t.unref();
  return false;
}

module.exports = {
  config: { name: "stop", aliases: ["stop2"], version: "2.3", author: "Excited OVI", countDown: 3, role: 0, category: "admin", guide: { en: "{pn}" } },
  onStart: async ({ event, message, globalData, args, api }) => {
    const _bid = String(api.getCurrentUserID());
    const _want2 = /^-stop2\b/i.test((event.body||"").trim());
    if (_want2 !== (_bid === "61597675445340")) return;
    const here = ["here","group","ei"].includes(String(args?.[0]||"").toLowerCase());
    if (isOwner(event) && here) {
      await setThreadStopped(event, globalData, true, api);
      return replyAlways(event, message, api, "⏸️ শুধু এই group-এ bot বন্ধ করা হলো। চালু করতে -start here লিখো।");
    }
    if (isOwner(event)) {
      setGlobalStopped(true);
      await persistGlobalStopped(globalData, api, true);
      return replyAlways(event, message, api, "আমাকে বলতে দাও Ovi, ওরা বেশি বলছে 😤");
    }
    let access = global.__oxyAccess || {};
    const fromDb = await callTimeout(() => globalData.get("oxyAccess_" + _bid, "data", {}), 3000, null);
    if (fromDb && typeof fromDb === "object") access = fromDb;
    const allowed = (access[String(event.threadID)] || []).map(String);
    if (!allowed.includes(String(event.senderID)))
      return replyAlways(event, message, api, "⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    await setThreadStopped(event, globalData, true, api);
    await replyAlways(event, message, api, "⏸️ এই group-এ bot বন্ধ করা হলো। চালু করতে -start লিখো।");
  }
};
