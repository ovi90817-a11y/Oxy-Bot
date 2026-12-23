// Owner-only: -unban @mention / reply / uid
// Lifts the ignore-ban set by -ban (bot answers the person again).
// Also clears any old per-group ban entry in this group, if present.
const OWNER_ID = "61596098282639";

function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((res) => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

function isOwner(senderID) {
  const id = String(senderID || "");
  const admins = (global.GoatBot?.config?.adminBot || []).map(String);
  return id === OWNER_ID || admins.includes(id)
    || (process.env.BOT_EXTRA_OWNER && id === String(process.env.BOT_EXTRA_OWNER));
}

module.exports = {
  config: {
    name: "unban",
    version: "2.1",
    author: "Excited OVI",
    countDown: 3,
    role: 2,
    category: "admin",
    description: { en: "Unban a person banned with -ban (owner only)" },
    guide: { en: "{pn} @mention | reply | uid" }
  },

  onStart: async ({ event, message, args, globalData, threadsData, usersData, api }) => {
    if (!isOwner(event.senderID))
      return message.reply("😤 এটা শুধু আমার boss ব্যবহার করতে পারবে!");

    const mentions = Object.keys(event.mentions || {});
    let target = null;
    if (mentions.length) target = mentions[0];
    else if (event.messageReply?.senderID) target = event.messageReply.senderID;
    else if (args[0] && !isNaN(args[0])) target = String(args[0]);
    if (!target)
      return message.reply("⚠️ যাকে unban করবে তাকে mention করো, বা তার message-এ reply দিয়ে -unban দাও।");
    const targetID = String(target);
    const botID = String(api.getCurrentUserID());

    let banned = await withTimeout(globalData.get("botBannedUsers_" + botID, "data", {}), 5000, null);
    if (!banned || typeof banned !== "object" || Array.isArray(banned))
      banned = global.__bannedUsers || {};

    let lifted = false;
    let name = banned[targetID]?.name || "";
    if (banned[targetID]) {
      delete banned[targetID];
      lifted = true;
    }
    // Reset the once-per-ban "Sorry, tell my owner." reply, so if the
    // person is banned again later it is said once in the new period.
    if (global.__juiceBanSorrySent) {
      for (const key of [...global.__juiceBanSorrySent])
        if (key.startsWith(targetID + ":")) global.__juiceBanSorrySent.delete(key);
    }
    global.__bannedUsers = banned;
    let saved = true;
    if (lifted) {
      try {
        await withTimeout(globalData.get("botBannedUsers_" + botID, "data", {}), 5000, null);
        saved = await withTimeout(
          globalData.set("botBannedUsers_" + botID, banned, "data").then(() => true),
          8000, false) === true;
      } catch (_) { saved = false; }
    }

    // Old per-group ban (previous -ban) in this group, if any.
    try {
      const dataBanned = await withTimeout(
        threadsData.get(event.threadID, "data.banned_ban", []), 5000, []);
      if (Array.isArray(dataBanned)) {
        const idx = dataBanned.findIndex(u => String(u.id) === targetID);
        if (idx !== -1) {
          dataBanned.splice(idx, 1);
          await withTimeout(threadsData.set(event.threadID, dataBanned, "data.banned_ban"), 5000, null);
          lifted = true;
        }
      }
    } catch (_) {}

    if (!lifted) return message.reply("⚠️ এই ব্যক্তি ban করা নেই।");
    if (!name) name = (event.mentions || {})[targetID] || "";
    if (!name && usersData?.getName)
      name = await withTimeout(usersData.getName(targetID), 4000, "") || "";
    name = String(name || targetID).trim() || targetID;
    return message.reply(`✅ ${name} কে unban করা হয়েছে। এখন bot আবার তার কথার উত্তর দেবে।`
      + (saved ? "" : "\n⚠️ কিন্তু save হয়নি, restart হলে আবার ban হয়ে যেতে পারে।"));
  }
};
