// Owner mentions a member and says "welcome" -> bot sends the welcome card
// with that member's pic + name (group, bot owner and admin on the card too).
// Example: "@Arisha Jannat welcome"  (owner only)
const fs = require("fs-extra");

const OWNER_ID = "61596098282639";
const BOT_ID = "61597787847467";

function withTimeout(promise, ms, fallback) {
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => setTimeout(() => res(fallback), ms))
  ]);
}

async function run(ctx, opts = {}) {
  const { event, api, message, usersData, threadsData } = ctx;
  const { threadID, senderID } = event;
  if (global.botStopped) return;
  if (!event.__personalAccessGranted && !(String(senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(senderID) === String(process.env.BOT_EXTRA_OWNER)))) return;

  const mentions = event.mentions || {};
  let targetID = Object.keys(mentions).find(id => String(id) !== BOT_ID);
  if (!targetID && event.messageReply?.senderID && String(event.messageReply.senderID) !== BOT_ID)
    targetID = String(event.messageReply.senderID);
  if (!targetID) {
    // Bare "-welcome": never stay silent, tell owner how to trigger.
    if (opts.fromCommand) {
      try { await withTimeout(message.reply("কাকে welcome করব? তাকে mention বা reply করে -welcome দাও 🎉"), 8000, null); } catch (_) {}
    }
    return;
  }
  let targetName = mentions[targetID] || null;
  if (!targetName && usersData?.getName)
    targetName = await withTimeout(usersData.getName(targetID), 5000, null);
  targetName = targetName || "New Member";

  // Dedupe: never send two cards for the same message.
  global.__welcomeCardSeen ??= new Set();
  const key = `${threadID}:${event.messageID || ""}`;
  if (event.messageID) {
    if (global.__welcomeCardSeen.has(key)) return;
    global.__welcomeCardSeen.add(key);
    if (global.__welcomeCardSeen.size > 500) global.__welcomeCardSeen.clear();
  }

  let threadName = "Our Group";
  try {
    const threadData = threadsData ? await withTimeout(threadsData.get(threadID), 5000, null) : null;
    if (threadData?.threadName) threadName = threadData.threadName;
    else if (api.getThreadInfo) {
      const info = await withTimeout(api.getThreadInfo(threadID), 8000, null);
      if (info?.name) threadName = info.name;
    }
  } catch (_) { /* keep default */ }

  let adminName = "Excited Ovi";
  try {
    if (usersData?.getName) adminName = (await withTimeout(usersData.getName(senderID), 5000, null)) || adminName;
  } catch (_) { /* keep default */ }

  let cardPath = null;
  try {
    const { createWelcomeCard } = require("../events/welcome.js");
    cardPath = await withTimeout(createWelcomeCard({
      userName: targetName,
      threadName,
      memberCount: event.participantIDs?.length || 0,
      inviterName: adminName,
      newUserID: String(targetID),
      inviterID: String(senderID),
      threadID,
      api
    }), 25000, null);
  } catch (err) {
    console.error("[WELCOMECARD] Card error:", err);
  }
  if (!cardPath) {
    // Card failed/timed out: text welcome instead of silence.
    try {
      await withTimeout(api.sendMessage
        ? api.sendMessage({ body: `Welcome ${targetName}! 🎉`, mentions: [{ tag: targetName, id: String(targetID) }] }, threadID)
        : message.send(`Welcome ${targetName}! 🎉`), 8000, null);
    } catch (_) {}
    return;
  }

  const body = `Welcome ${targetName}! 🎉`;
  const form = {
    body,
    mentions: [{ tag: targetName, id: String(targetID) }],
    attachment: fs.createReadStream(cardPath)
  };
  try {
    if (api.sendMessage) await withTimeout(api.sendMessage(form, threadID), 15000, null);
    else await withTimeout(message.send(form), 15000, null);
  } catch (err) {
    console.error("[WELCOMECARD] Send error:", err);
  } finally {
    await fs.remove(cardPath).catch(() => {});
  }
}

module.exports = {
  config: {
    name: "welcomecard",
    aliases: ["welcome"],
    version: "1.1",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    personalAccess: true,
    category: "box chat",
    description: { en: "Mention a member and say welcome to send their welcome card (owner only)" },
    guide: { en: "Chat e lekho: @member welcome\nOr {pn} @member" }
  },

  onStart: async (ctx) => {
    if (ctx.event.isGroup === false) return;
    await run(ctx, { fromCommand: true });
  },

  onChat: async (ctx) => {
    const { event } = ctx;
    if (event.isGroup === false) return;
    const body = String(event.body || "");
    if (!/welcome|ওয়েলকাম/i.test(body)) return;
    if (!event.mentions || !Object.keys(event.mentions).length) return;
    await run(ctx);
  }
};
