const createFuncMessage = global.utils.message;
const _withTimeout = (promise, ms, fallback) => Promise.race([
  Promise.resolve(promise).catch(() => fallback),
  new Promise(res => setTimeout(() => res(fallback), ms))
]);
const handlerCheckDB = require("./handlerCheckData.js");

module.exports = (
  api,
  threadModel,
  userModel,
  dashBoardModel,
  globalModel,
  usersData,
  threadsData,
  dashBoardData,
  globalData
) => {
  const handlerEvents = require(
    process.env.NODE_ENV == "development"
      ? "./handlerEvents.dev.js"
      : "./handlerEvents.js"
  )(
    api,
    threadModel,
    userModel,
    dashBoardModel,
    globalModel,
    usersData,
    threadsData,
    dashBoardData,
    globalData
  );

  return async function (event) {
    // 🚫 Never react to the bot's own messages/events. Without this, a
    // reply containing a trigger word (e.g. "Bot"/"Ovi"/"মালিক") is
    // delivered back to the bot and it replies to itself — the double
    // reply seen in TEST DRIVE. No exceptions, not even -start.
    const _selfIDs = new Set(["61597787847467"]);
    if (global.GoatBot?.botID) _selfIDs.add(String(global.GoatBot.botID));
    if (global.botID) _selfIDs.add(String(global.botID));
    try {
      const _currentID =
        typeof api.getCurrentUserID === "function" && api.getCurrentUserID();
      if (_currentID) _selfIDs.add(String(_currentID));
    } catch (_) {}
    const _actorID = event.senderID || event.userID || event.author;
    // 🕸️ start: only main owner (or the bot account itself, which the
    // owner sends from) — clears global+thread stop and replies 🕸️.
    // Bot's own 🕸️ reply IDs are remembered so it never loops.
    const _webGuard = (global.__juiceWebGuard ??= new Map());
    const _webLastSent = _webGuard.get(String(event.threadID)) || 0;
    if ((event.body || "").replace(/[\uFE0F\u200D]/g, "").trim() === "🕸"
      && (String(_actorID) === "61596098282639" || _selfIDs.has(String(_actorID)))
      && !(global.__juiceWebSent || new Set()).has(String(event.messageID))
      && !(_selfIDs.has(String(_actorID)) && Date.now() - _webLastSent < 10000)) {
      _webGuard.set(String(event.threadID), Date.now());
      console.log("[JUICE] web start trigger from", String(_actorID));
      global.botStopped = false;
      global.__botStoppedLocalAt = Date.now();
      global.__botStoppedLocalValue = false;
      global.__stoppedThreads = {};
      global.__stoppedThreadsLocalAt = Date.now();
      try {
        const _bid = String((typeof api.getCurrentUserID === "function" && api.getCurrentUserID()) || global.GoatBot?.botID || "");
        if (globalData && _bid) {
          _withTimeout(globalData.set("botStopped_" + _bid, false, "data"), 3000, undefined);
          _withTimeout(globalData.set("botStoppedThreads_" + _bid, {}, "data"), 3000, undefined);
        }
      } catch (_) {}
      try {
        await new Promise((resolve) => {
          let done = false; const fin = () => { if (!done) { done = true; resolve(); } };
          const ret = api.sendMessage("🕸️", event.threadID, (err, info) => {
            const mid = info?.messageID || info?.messageId;
            if (mid) (global.__juiceWebSent ??= new Set()).add(String(mid));
            fin();
          }, event.messageID);
          if (ret && typeof ret.then === "function")
            ret.then(info => {
              const mid = info?.messageID || info?.messageId;
              if (mid) (global.__juiceWebSent ??= new Set()).add(String(mid));
              fin();
            }).catch(fin);
          setTimeout(fin, 10000);
        });
      } catch (_) {}
      return;
    }
    if (_actorID && _selfIDs.has(String(_actorID))) return;

    // ✅ Anti-Inbox Protection (E2EE messages are never normal inbox spam)
    if (
      !event.isE2EE &&
      global.GoatBot.config.antiInbox == true &&
      (event.senderID == event.threadID ||
        event.userID == event.senderID ||
        event.isGroup == false) &&
      (event.senderID || event.userID || event.isGroup == false)
    )
      return;

    // Reply = mention: replying to someone's message with a command
    // (e.g. reply + "-pair") targets that person, same as mentioning
    // them. Applies to every command that reads event.mentions.
    try {
      const _replyID = event.messageReply?.senderID;
      const _isCmd = /^-/.test((event.body || "").trim());
      if (_isCmd && _replyID && String(_replyID) !== String(event.senderID)
        && !_selfIDs.has(String(_replyID))
        && !Object.keys(event.mentions || {}).length) {
        let _rname = event.messageReply?.senderName || "";
        if (!_rname && usersData?.getName) _rname = await _withTimeout(usersData.getName(_replyID), 1500, "");
        event.mentions = { [String(_replyID)]: _rname || "User" };
      }
    } catch (_) {}

    const message = createFuncMessage(api, event);
    await _withTimeout(handlerCheckDB(usersData, threadsData, event), 3000, undefined);

    const handlerChat = await handlerEvents(event, message);
    if (!handlerChat) return;

    const {
      onAnyEvent,
      onFirstChat,
      onStart,
      onChat,
      onReply,
      onEvent,
      handlerEvent,
      onReaction,
      typ,
      presence,
      read_receipt
    } = handlerChat;

    // 🔁 Dedupe onChat: if the same message is delivered twice (MQTT
    // redelivery / reconnect replay), onChat handlers (baby/bot trigger,
    // owner reply, autoreact...) must run only once for that messageID.
    const runOnChatOnce = () => {
      if (!event.messageID) return onChat();
      const seen = (global.__juiceOnChatSeen ??= new Map());
      const now = Date.now();
      const key = `${event.threadID || ""}:${event.messageID}`;
      const last = seen.get(key);
      if (last && now - last < 10 * 60 * 1000) return;
      seen.set(key, now);
      // Keep the cache bounded: drop expired entries, cap total size.
      if (seen.size > 1000) {
        for (const [k, t] of seen) {
          if (now - t >= 10 * 60 * 1000 || seen.size > 1000) seen.delete(k);
          if (seen.size <= 1000) break;
        }
      }
      return onChat();
    };

    // Sync the stopped flag from the shared database (cached 2s) so that
    // during a deploy, when old and new instances briefly run together,
    // -stop silences both instead of only the one that received it.
    try {
      const _nowSync = Date.now();
      if (globalData && (!global.__botStoppedSyncAt || _nowSync - global.__botStoppedSyncAt > 2000)) {
        global.__botStoppedSyncAt = _nowSync;
        const _bid = String((typeof api.getCurrentUserID === "function" && api.getCurrentUserID()) || global.GoatBot?.botID || "");
        const [_shared, _acc, _st, _banned] = await Promise.all([
          _withTimeout(globalData.get("botStopped_" + _bid, "data", false), 2000, undefined),
          _withTimeout(globalData.get("oxyAccess_" + _bid, "data", {}), 2000, global.__oxyAccess || {}),
          _withTimeout(globalData.get("botStoppedThreads_" + _bid, "data", {}), 2000, global.__stoppedThreads || {}),
          _withTimeout(globalData.get("botBannedUsers_" + _bid, "data", {}), 2000, global.__bannedUsers || {})
        ]);
        // A fresh local start/stop wins over a stale DB copy until its
        // persist (with background retries) has had time to land —
        // otherwise -start could silently flip back to stopped ~10s
        // later when the DB write had hung or failed.
        const _localAge = Date.now() - (global.__botStoppedLocalAt || 0);
        if (typeof _shared === "boolean"
          && !(_localAge < 120000 && typeof global.__botStoppedLocalValue === "boolean"
            && _shared !== global.__botStoppedLocalValue))
          global.botStopped = _shared;
        global.__oxyAccess = _acc || {};
        if (!(Date.now() - (global.__stoppedThreadsLocalAt || 0) < 120000))
          global.__stoppedThreads = _st || {};
        if (_banned && typeof _banned === "object" && !Array.isArray(_banned)) {
          // Preserve the "Sorry, tell my owner." once-per-ban flag if the
          // DB copy has not caught up with a reply already sent here.
          const _sorrySent = global.__juiceBanSorrySent;
          if (_sorrySent) {
            for (const [_id, _entry] of Object.entries(_banned)) {
              if (_entry && typeof _entry === "object"
                && _sorrySent.has(`${_id}:${_entry.at || "legacy"}`))
                _entry.sorrySent = true;
            }
          }
          global.__bannedUsers = _banned;
        }
      }
    } catch (_) {}

    // 🚫 Owner ignore-ban (-ban): a banned person has no relationship
    // with the bot — nothing they say is acted on, everywhere, until the
    // owner runs -unban. Only their FIRST message in a ban period gets
    // the exact reply "Sorry, tell my owner." — after that, silence for
    // the rest of the ban. Unban + re-ban starts a new period (new ban
    // timestamp), so the reply is given once again. Their
    // reactions/events are silently ignored. Other people's commands
    // mentioning/replying to a banned person are also ignored (no
    // pair/kiss/etc. with them); the owner is never ignored.
    const _bannedUsers = global.__bannedUsers || {};
    const _isOwnerActor = String(_actorID || "") === "61596098282639"
      || (process.env.BOT_EXTRA_OWNER && String(_actorID || "") === String(process.env.BOT_EXTRA_OWNER));
    if (!_isOwnerActor && _actorID && _bannedUsers[String(_actorID)]) {
      const _isBannedMessage = event.type === "message"
        || event.type === "message_reply"
        || (!event.type && !!event.body);
      const _banEntry = _bannedUsers[String(_actorID)];
      const _sorrySent = (global.__juiceBanSorrySent ??= new Set());
      const _sorryKey = `${_actorID}:${_banEntry?.at || "legacy"}`;
      if (_isBannedMessage && event.threadID
        && !_banEntry?.sorrySent && !_sorrySent.has(_sorryKey)) {
        // Claim the one reply before sending so concurrent/redelivered
        // messages cannot each trigger it.
        _sorrySent.add(_sorryKey);
        if (_banEntry && typeof _banEntry === "object") _banEntry.sorrySent = true;
        let _sent = false;
        let _sendTimer;
        try {
          _sent = await Promise.race([
            Promise.resolve(api.sendMessage("Sorry, tell my owner.", event.threadID, event.messageID))
              .then(() => true).catch(() => false),
            new Promise(res => { _sendTimer = setTimeout(() => res(false), 15000); })
          ]);
        } catch (_) { _sent = false; }
        clearTimeout(_sendTimer);
        if (_sent) {
          // Persist the flag on the ban entry so a restart/deploy does
          // not make the bot say it a second time in this ban period.
          try {
            if (globalData) {
              const _bid = String((typeof api.getCurrentUserID === "function" && api.getCurrentUserID()) || global.GoatBot?.botID || "");
              await _withTimeout(globalData.get("botBannedUsers_" + _bid, "data", {}), 5000, null);
              await _withTimeout(globalData.set("botBannedUsers_" + _bid, global.__bannedUsers, "data"), 8000, null);
            }
          } catch (_) {}
        } else {
          // Send failed: release the claim so their next message can
          // still get the one reply.
          _sorrySent.delete(_sorryKey);
          if (_banEntry && typeof _banEntry === "object") delete _banEntry.sorrySent;
        }
      }
      return;
    }
    if (!_isOwnerActor && /^-/.test((event.body || "").trim())) {
      const _targets = Object.keys(event.mentions || {}).map(String);
      if (event.messageReply?.senderID) _targets.push(String(event.messageReply.senderID));
      if (_targets.some(id => _bannedUsers[id])) return;
    }

    const _body = (event.body || "").trim().toLowerCase();
    const _threadStopped = !!(global.__stoppedThreads || {})[String(event.threadID)];
    const _hasOxyAccs = ((global.__oxyAccess || {})[String(event.threadID)] || [])
      .map(String).includes(String(event.senderID));
    const _isOwnerSender = String(event.senderID) === "61596098282639"
      || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER));
    // An oxyaccs member may restart only their own group, and only when
    // the bot is not globally stopped by the owner — otherwise start.js
    // replied "group-e chalu holo" while the global stop kept silencing
    // every reply in that group.
    const _isOwnerStart =
      (_isOwnerSender || (_hasOxyAccs && !global.botStopped)) &&
      (/^-start2?\b/.test(_body) || _body === "start" || _body === "start2");
    const _stoppedHere = global.botStopped || _threadStopped;
    // Stopped means stopped: no onAnyEvent/onFirstChat/onChat (baby/bot
    // trigger, autoreact, adminmention, autolink, owner reply...), command
    // or reply answers at all — only the owner's start/-start gets through.

    // Owner protection: fun/effect commands cannot target Excited OVI.
    const _cmdName = (_body.match(/^-([a-z0-9_]+)/) || [])[1] || "";
    const _effectCmds = new Set(["hijla","chagol","murgi","gu","tuntun","toilet","tv","jail","kill","kidnap","wanted","rip","trash","hitler","xray","slap","butslap","dog","bondhu","amarbondhu","relation","marry","kiss","kiss2","hug","propose","roast","kicked","suspend","hack","blur","nokia","pet","myex","fakechat","fakechat2","post","videocall"]);
    const _mentionsOwner = Object.keys(event.mentions || {}).map(String).includes("61596098282639")
      || String(event.messageReply?.senderID || "") === "61596098282639";
    if (_effectCmds.has(_cmdName) && _mentionsOwner && String(event.senderID) !== "61596098282639") {
      try { await api.sendMessage("⛔ মালিক Excited OVI-কে mention দিয়ে এটা করা যাবে না।", event.threadID, event.messageID); } catch (_) {}
      return;
    }

    // Guarded: a throwing onAnyEvent handler must never block the
    // owner's -start dispatch below.
    // Guarded dispatch: a rejecting handler must log, never surface as
    // an unhandled rejection or block the owner's -start.
    const _guard = (p, label) => Promise.resolve(p).catch(err =>
      console.error("[HANDLER] " + label + " failed:", err && err.message ? err.message : err));
    if (!_stoppedHere || _isOwnerStart) { try { _guard(onAnyEvent(), "onAnyEvent"); } catch (_) {} }

    switch (event.type) {
      case "message":
      case "message_reply":
      case "message_unsend": {
        if (!_stoppedHere) { _guard(onFirstChat(), "onFirstChat"); _guard(runOnChatOnce(), "onChat"); _guard(onStart(), "onStart"); _guard(onReply(), "onReply"); }
        else if (_isOwnerStart && (_body === "start" || _body === "start2")) { _guard(runOnChatOnce(), "onChat"); } // bare start: start.js onChat restarts
        else if (_isOwnerStart && /^-start2?\b/.test(_body)) { _guard(onStart(), "onStart"); }
        break;
      }

      case "event":
        if (!_stoppedHere) {
          _guard(handlerEvent(), "handlerEvent");
          _guard(onEvent(), "onEvent");
        } else {
          // Bot off thakleo welcome card ar antileave add-back jabe.
          _guard(handlerEvent(["welcome", "antileave"]), "handlerEvent");
        }
        break;

      case "message_reaction":
        if (_stoppedHere) break;
        _guard(onReaction(), "onReaction");

        // 💣 React-Unsend System
        try {
          const cfg = global.GoatBot.config.reactUnsend || {};
          const adminIDs = global.GoatBot.config.adminBot || [];
          const isAdmin = adminIDs.includes(event.userID || event.senderID);

          if (
            cfg.enable &&
            cfg.emojis?.includes(event.reaction) &&
            (!cfg.onlyAdmin || isAdmin)
          ) {
            await api.unsendMessage(event.messageID);
          }
        } catch (err) {
          console.error("❌ React-Unsend Error:", err);
        }

        break;

      case "typ":
        typ();
        break;

      case "presence":
        presence();
        break;

      case "read_receipt":
        read_receipt();
        break;

      default:
        break;
    }
  };
};
