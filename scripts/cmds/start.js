// Owner: -start starts the bot everywhere.
// Member with oxyaccs in this group: -start starts the bot in this group only.
const OWNER_ID = "61596098282639";

// Every await below is timeout-bounded: a hung DB/send must never leave
// -start silent (that is exactly what happened after -stop: the DB save
// hung, so the reply was never reached).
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
// without reply-to if the first attempt fails or times out. Each attempt
// is bounded at 10s, so -start can never hang silent waiting on a send
// that never resolves. Callback-aware: some fca builds only signal
// completion through the callback, not the returned promise.
function sendOnce(api, text, threadID, messageID) {
  return callTimeout(() => new Promise((resolve) => {
    let settled = false;
    const done = (ok) => { if (!settled) { settled = true; resolve(ok); } };
    try {
      const ret = messageID
        ? api.sendMessage(text, threadID, (err) => done(!err), messageID)
        : api.sendMessage(text, threadID, (err) => done(!err));
      if (ret && typeof ret.then === "function")
        ret.then(() => done(true)).catch(() => done(false));
      else if (ret !== undefined && typeof ret !== "object")
        done(true);
    } catch (_) { done(false); }
  }), 10000, false);
}
async function replyAlways(event, message, api, text) {
  if (api && typeof api.sendMessage === "function") {
    if (await sendOnce(api, text, event.threadID, event.messageID)) return true;
    return sendOnce(api, text, event.threadID, null);
  }
  return callTimeout(async () => { await message.reply(text); return true; }, 10000, false);
}

async function hasAccess(event, globalData, api) {
  let access = global.__oxyAccess || {};
  const fromDb = await callTimeout(
    () => globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}),
    3000, null);
  if (fromDb && typeof fromDb === "object") access = fromDb;
  return (access[String(event.threadID)] || []).map(String).includes(String(event.senderID));
}

// Persist the global stopped flag. Local state is set immediately by the
// caller; this only writes the DB copy (for other instances/restarts).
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

// Local state first, DB persist in the background: the reply must never
// wait on a DB read/write (a hung DB left -start silent). The handler's
// 2s sync keeps global.__stoppedThreads current, and the persist retry
// below (token-guarded) lands the DB copy without blocking the reply.
function setThreadStopped(event, globalData, value, api) {
  const key = "botStoppedThreads_" + String(api.getCurrentUserID());
  const stopped = { ...(global.__stoppedThreads || {}) };
  if (value) stopped[String(event.threadID)] = true; else delete stopped[String(event.threadID)];
  global.__stoppedThreads = stopped;
  global.__stoppedThreadsLocalAt = Date.now();
  const token = (global.__stoppedThreadsPersistToken = (global.__stoppedThreadsPersistToken || 0) + 1);
  const attempt = () => callTimeout(async () => {
    await globalData.get(key, "data", {});
    await globalData.set(key, global.__stoppedThreads, "data");
    return true;
  }, 3000, false);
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
  attempt().then(ok => {
    if (!ok && global.__stoppedThreadsPersistToken === token) {
      const t = setTimeout(retry, 5000);
      if (t.unref) t.unref();
    }
  }).catch(() => {});
}

// Owner global -start means bot on everywhere: also clear every
// per-group stop, otherwise a group stopped with "-stop here" stayed
// silent after the owner restarted globally ("bot off, reply dey na"
// in that one group).
function clearAllThreadStopped(globalData, api) {
  global.__stoppedThreads = {};
  global.__stoppedThreadsLocalAt = Date.now();
  const token = (global.__stoppedThreadsPersistToken = (global.__stoppedThreadsPersistToken || 0) + 1);
  const key = "botStoppedThreads_" + String(api.getCurrentUserID());
  const attempt = () => callTimeout(async () => {
    await globalData.get(key, "data", {});
    await globalData.set(key, {}, "data");
    return true;
  }, 3000, false);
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
  // Background only — never block the -start reply on this write.
  attempt().then(ok => {
    if (!ok && global.__stoppedThreadsPersistToken === token) {
      const t = setTimeout(retry, 5000);
      if (t.unref) t.unref();
    }
  }).catch(() => {});
}

module.exports = {
  config: { name: "start", aliases: ["start2"], version: "2.4", author: "Excited OVI", countDown: 3, role: 0, category: "admin", guide: { en: "{pn}" } },
  onStart: async ({ event, message, globalData, args, api }) => {
    const _want2 = /^-start2\b/i.test((event.body||"").trim());
    if (_want2 !== (String(api.getCurrentUserID()) === "61597675445340")) return;
    const here = ["here","group","ei"].includes(String(args?.[0]||"").toLowerCase());
    if (isOwner(event) && here) {
      await setThreadStopped(event, globalData, false, api);
      return replyAlways(event, message, api, "▶️ এই group-এ bot আবার চালু হলো!");
    }
    if (isOwner(event)) {
      setGlobalStopped(false);
      // Persist in the background (token-guarded retries inside); the
      // reply goes out now, never after a possibly-hung DB write.
      persistGlobalStopped(globalData, api, false).catch(() => {});
      clearAllThreadStopped(globalData, api);
      return replyAlways(event, message, api, "▶️ Bot আবার চালু হলো!");
    }
    if (!(await hasAccess(event, globalData, api)) || global.botStopped)
      return replyAlways(event, message, api, "⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    await setThreadStopped(event, globalData, false, api);
    await replyAlways(event, message, api, "▶️ এই group-এ bot আবার চালু হলো!");
  },
  // Bare "stop"/"start" (no prefix): owner = everywhere, oxyaccs member = this group.
  onChat: async ({ event, message, globalData, api }) => {
    const body = (event.body || "").trim().toLowerCase();
    if (!["stop","start","stop2","start2"].includes(body)) return;
    const _want2 = body.endsWith("2");
    if (_want2 !== (String(api.getCurrentUserID()) === "61597675445340")) return;
    if (isOwner(event)) {
      if (body.startsWith("stop")) {
        setGlobalStopped(true);
        await persistGlobalStopped(globalData, api, true);
        await replyAlways(event, message, api, "আমাকে বলতে দাও Ovi, ওরা বেশি বলছে 😤");
      } else {
        // Bare "start" always restarts AND always replies, even if the
        // bot was only stopped in this thread or already running.
        setGlobalStopped(false);
        persistGlobalStopped(globalData, api, false).catch(() => {});
        clearAllThreadStopped(globalData, api);
        await replyAlways(event, message, api, "▶️ Bot আবার চালু হলো!");
      }
      return;
    }
    if (!(await hasAccess(event, globalData, api))) return;
    if (body.startsWith("stop")) {
      await setThreadStopped(event, globalData, true, api);
      await replyAlways(event, message, api, "⏸️ এই group-এ bot বন্ধ করা হলো। চালু করতে -start লিখো।");
    } else {
      await setThreadStopped(event, globalData, false, api);
      await replyAlways(event, message, api, "▶️ এই group-এ bot আবার চালু হলো!");
    }
  }
};
