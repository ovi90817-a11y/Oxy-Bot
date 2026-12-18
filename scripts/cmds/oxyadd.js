// -oxyadd @mention — owner only.
// Adds the mentioned user's friends to the current group.
//
// LIMITATION: FCA's api.getFriendsList() takes no userID argument; it only
// returns the BOT account's own friend list. There is no FCA method for
// another user's friends. Best effort below:
//   1. Try getFriendsList(targetID) in case the fork supports a uid.
//   2. Verify: also fetch getFriendsList() (bot's own). If both lists are
//      identical and the target is not the bot, the uid was ignored, so we
//      refuse to add the bot's friends under a false label and tell the owner.
//   3. If the mentioned user IS the bot, its friend list is used directly.
module.exports = {
  config: {
    name: "oxyadd",
    version: "1.0",
    author: "Excited OVI",
    countDown: 10,
    role: 2,
    shortDescription: "Mention করা user-এর friend list group-এ add করো",
    longDescription: "Owner only. -oxyadd দিয়ে যাকে mention দেবে, তার friend list-এর সবাইকে এই group-এ add করার চেষ্টা করবে।",
    category: "admin",
    guide: "{pn}oxyadd @mention"
  },
  onStart: async function ({ api, event, message, args }) {
    const OWNER_ID = "61596098282639";
    const threadID = event.threadID;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const reply = async (body) => {
      try { return await message.reply(body); }
      catch (e) { try { return await api.sendMessage(body, threadID); } catch (e2) {} }
    };
    // FCA methods may be promise- or callback-style; support both, with timeout.
    const callApi = (fn, ...a) => new Promise((resolve) => {
      if (typeof fn !== "function") return resolve(null);
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const timer = setTimeout(() => finish(null), 20000);
      try {
        const r = fn(...a, (err, data) => { clearTimeout(timer); finish(err ? null : (data !== undefined ? data : true)); });
        if (r && typeof r.then === "function")
          r.then(v => { clearTimeout(timer); finish(v); }).catch(() => { clearTimeout(timer); finish(null); });
      } catch (e) { clearTimeout(timer); finish(null); }
    });
    const normalizeFriends = (list) => {
      if (!list) return null;
      const arr = Array.isArray(list) ? list : Object.values(list);
      const ids = arr
        .map(f => String((f && (f.userID || f.id || f.uid)) || ""))
        .filter(id => /^\d+$/.test(id));
      return ids.length ? [...new Set(ids)] : null;
    };

    if (String(event.senderID) !== OWNER_ID)
      return reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");

    // Target: first mention, else replied-to user, else numeric arg.
    let targetID = null;
    const mentionIDs = event.mentions ? Object.keys(event.mentions) : [];
    if (mentionIDs.length) targetID = String(mentionIDs[0]);
    else if (event.messageReply && event.messageReply.senderID) targetID = String(event.messageReply.senderID);
    else if (args && args[0] && /^\d+$/.test(args[0])) targetID = args[0];
    if (!targetID)
      return reply("ব্যবহার: -oxyadd @mention — যাকে mention দেবে তার friend list group-এ add হবে।");

    const botID = String(api.getCurrentUserID());

    const threadInfo = await callApi(api.getThreadInfo, threadID);
    if (!threadInfo || !threadInfo.isGroup)
      return reply("এটা group না, group-এ ব্যবহার করো।");
    const memberIDs = new Set((threadInfo.participantIDs || []).map(String));

    global.__oxyaddRunning ??= {};
    if (global.__oxyaddRunning[threadID])
      return reply("⏳ আগের -oxyadd এখনো চলছে, শেষ হলে আবার দাও।");
    global.__oxyaddRunning[threadID] = true;

    try {
      let targetName = targetID;
      const info = await callApi(api.getUserInfo, targetID);
      if (info && info[targetID] && info[targetID].name) targetName = info[targetID].name;

      if (typeof api.getFriendsList !== "function")
        return reply("⚠️ এই bot-এ friend list আনার API নেই।");

      await reply(`🔍 ${targetName}-এর friend list খুঁজছি...`);

      let friendIDs = null;
      if (targetID === botID) {
        friendIDs = normalizeFriends(await callApi(api.getFriendsList));
      } else {
        // Best effort: some forks accept a uid. Verify it wasn't ignored by
        // comparing against the bot's own list.
        const withTarget = normalizeFriends(await callApi(api.getFriendsList, targetID));
        if (withTarget) {
          const botOwn = normalizeFriends(await callApi(api.getFriendsList));
          const sameAsBot = botOwn
            && botOwn.length === withTarget.length
            && withTarget.every(id => botOwn.includes(id));
          if (!sameAsBot) friendIDs = withTarget;
        }
      }

      if (!friendIDs) {
        return reply(
          `⚠️ ${targetName}-এর friend list আনা যাচ্ছে না।\n` +
          `Facebook bot-কে শুধু নিজের (bot account-এর) friend list দেখতে দেয়, অন্য কারো friend list দেখার উপায় নেই।\n` +
          `👉 Bot-কে mention দিয়ে -oxyadd দিলে bot-এর friend list-এর সবাইকে এই group-এ add করে দেব।`
        );
      }

      const MAX_ADD = 100; // one run cap, to lower checkpoint/block risk
      const toAdd = friendIDs.filter(id => id !== botID && !memberIDs.has(id));
      const skipped = friendIDs.length - toAdd.length;
      const batch = toAdd.slice(0, MAX_ADD);
      const leftover = toAdd.length - batch.length;

      if (!batch.length)
        return reply(`ℹ️ ${targetName}-এর friend list-এর ${friendIDs.length} জনই আগে থেকে এই group-এ আছে।`);

      await reply(`➕ ${batch.length} জনকে add করছি... (আগে থেকে আছে ${skipped} জন)`);

      let added = 0, failed = 0;
      for (const id of batch) {
        const ok = await callApi(api.addUserToGroup, id, threadID);
        if (ok) added++; else failed++;
        await sleep(2500); // slow down to avoid Facebook block/checkpoint
      }

      let summary =
        `✅ শেষ!\n` +
        `➕ Add হয়েছে: ${added} জন\n` +
        `⏭️ আগে থেকে group-এ ছিল: ${skipped} জন\n` +
        `❌ Add হয়নি: ${failed} জন`;
      if (failed) summary += `\n(privacy setting / stranger-add বন্ধ থাকলে add হয় না)`;
      if (threadInfo.approvalMode) summary += `\n📌 Group-এ approval mode চালু আছে — কেউ কেউ approval list-এ যেতে পারে।`;
      if (leftover) summary += `\n⏳ বাকি ${leftover} জন পরের বার -oxyadd দিলে add হবে।`;
      return reply(summary);
    } catch (err) {
      console.error("oxyadd error:", err && err.message);
      return reply("⚠️ -oxyadd করতে গিয়ে error হয়েছে, আবার চেষ্টা করো।");
    } finally {
      delete global.__oxyaddRunning[threadID];
    }
  }
};
