// Owner-only ignore-ban: -ban @mention / reply / uid
// Banned person has no relationship with the bot anymore: nothing they
// say is acted on, in every group and inbox, until the owner runs
// -unban. Only their first message in a ban period gets the exact
// reply "Sorry, tell my owner." — after that, silence until unban.
// Persisted in globalData
// under botBannedUsers_<botID> so it survives restarts/deploys.
// (-ban list shows the list; -ban unban @mention also lifts a ban.)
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

async function loadBanned(globalData, botID) {
  let banned = await withTimeout(globalData.get("botBannedUsers_" + botID, "data", {}), 5000, null);
  if (!banned || typeof banned !== "object" || Array.isArray(banned))
    banned = global.__bannedUsers || {};
  return banned;
}

async function saveBanned(globalData, botID, banned) {
  global.__bannedUsers = banned;
  try {
    await withTimeout(globalData.get("botBannedUsers_" + botID, "data", {}), 5000, null);
    const ok = await withTimeout(
      globalData.set("botBannedUsers_" + botID, banned, "data").then(() => true),
      8000, false);
    return ok === true;
  } catch (_) { return false; }
}

// Forget that the one "Sorry, tell my owner." reply was already sent,
// so a later re-ban starts a fresh period and gets it once again.
function clearSorrySent(targetID) {
  const sent = global.__juiceBanSorrySent;
  if (!sent) return;
  for (const key of [...sent])
    if (key.startsWith(String(targetID) + ":")) sent.delete(key);
}

function pickTarget(event, args, startAt = 0) {
  const mentions = Object.keys(event.mentions || {});
  if (mentions.length) return mentions[0];
  if (event.messageReply?.senderID) return event.messageReply.senderID;
  const arg = args[startAt];
  if (arg && !isNaN(arg)) return String(arg);
  return null;
}

module.exports = {
  config: {
    name: "ban",
    version: "2.2",
    author: "Excited OVI",
    countDown: 3,
    role: 2,
    category: "admin",
    description: { en: "Ban a person: bot replies 'Sorry, tell my owner.' only once, then stays silent (owner only)" },
    guide: { en: "{pn} @mention | reply | uid\n{pn} list\n{pn} unban @mention" }
  },

  onStart: async ({ event, message, args, globalData, usersData, api }) => {
    if (!isOwner(event.senderID))
      return message.reply("😤 এটা শুধু আমার boss ব্যবহার করতে পারবে!");

    const botID = String(api.getCurrentUserID());
    const banned = await loadBanned(globalData, botID);
    const sub = String(args[0] || "").toLowerCase();

    if (sub === "list") {
      const ids = Object.keys(banned);
      if (!ids.length) return message.reply("📑 কেউ ban করা নেই।");
      let msg = `🚫 Ban list (মোট ${ids.length} জন)\n━━━━━━━━━━━━━━`;
      ids.forEach((id, i) => { msg += `\n${i + 1}. ${banned[id]?.name || id}\n   UID: ${id}`; });
      msg += "\n━━━━━━━━━━━━━━\nUnban করতে: -unban @mention";
      return message.reply(msg);
    }

    const unbanMode = sub === "unban";
    const target = pickTarget(event, args, unbanMode ? 1 : 0);
    if (!target)
      return message.reply(unbanMode
        ? "⚠️ যাকে unban করবে তাকে mention করো, বা তার message-এ reply দিয়ে -unban দাও।"
        : "⚠️ যাকে ban করবে তাকে mention করো, বা তার message-এ reply দিয়ে -ban দাও।");
    const targetID = String(target);

    if (unbanMode) {
      if (!banned[targetID]) return message.reply("⚠️ এই ব্যক্তি ban করা নেই।");
      const name = banned[targetID]?.name || targetID;
      delete banned[targetID];
      clearSorrySent(targetID);
      const saved = await saveBanned(globalData, botID, banned);
      return message.reply(`✅ ${name} কে unban করা হয়েছে। এখন bot আবার তার কথার উত্তর দেবে।`
        + (saved ? "" : "\n⚠️ কিন্তু save হয়নি, restart হলে আবার ban হয়ে যেতে পারে।"));
    }

    if (targetID === OWNER_ID || isOwner(targetID) || targetID === botID)
      return message.reply("⛔ boss বা bot-কে ban করা যাবে না।");
    if (banned[targetID])
      return message.reply(`⚠️ ${banned[targetID]?.name || targetID} আগেই ban করা আছে।`);

    let name = (event.mentions || {})[targetID] || event.messageReply?.senderName || "";
    if (!name && usersData?.getName)
      name = await withTimeout(usersData.getName(targetID), 4000, "") || "";
    name = String(name || targetID).trim() || targetID;

    clearSorrySent(targetID);
    banned[targetID] = { name, at: Date.now() };
    const saved = await saveBanned(globalData, botID, banned);
    return message.reply(`🚫 ${name} ban করা হয়েছে।\nসে প্রথমবার কিছু বললে bot একবার শুধু বলবে: Sorry, tell my owner.\nতারপর unban না করা পর্যন্ত bot চুপ থাকবে, তার সাথে কোনো সম্পর্ক থাকবে না।`
      + (saved ? "" : "\n⚠️ কিন্তু save হয়নি, restart হলে ban উঠে যেতে পারে।"));
  }
};
