// Owner mentions a member and says "welcome" -> bot sends the welcome card
// with that member's pic + name (group, bot owner and admin on the card too).
// Example: "@Arisha Jannat welcome"  (owner only)
const fs = require("fs-extra");

const OWNER_ID = "61596098282639";
const BOT_ID = "61597787847467";

async function run(ctx) {
  const { event, api, message, usersData, threadsData } = ctx;
  const { threadID, senderID } = event;
  if (global.botStopped) return;
  if (!(String(senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(senderID) === String(process.env.BOT_EXTRA_OWNER)))) return;

  const mentions = event.mentions || {};
  const targetID = Object.keys(mentions).find(id => String(id) !== BOT_ID);
  if (!targetID) return;
  const targetName = mentions[targetID] || "New Member";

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
    const threadData = threadsData ? await threadsData.get(threadID) : null;
    if (threadData?.threadName) threadName = threadData.threadName;
    else if (api.getThreadInfo) {
      const info = await api.getThreadInfo(threadID);
      if (info?.name) threadName = info.name;
    }
  } catch (_) { /* keep default */ }

  let adminName = "Excited Ovi";
  try {
    if (usersData?.getName) adminName = await usersData.getName(senderID);
  } catch (_) { /* keep default */ }

  let cardPath = null;
  try {
    const { createWelcomeCard } = require("../events/welcome.js");
    cardPath = await createWelcomeCard({
      userName: targetName,
      threadName,
      memberCount: event.participantIDs?.length || 0,
      inviterName: adminName,
      newUserID: String(targetID),
      inviterID: String(senderID),
      threadID,
      api
    });
  } catch (err) {
    console.error("[WELCOMECARD] Card error:", err);
  }
  if (!cardPath) return;

  const body = `Welcome ${targetName}! 🎉`;
  const form = {
    body,
    mentions: [{ tag: targetName, id: String(targetID) }],
    attachment: fs.createReadStream(cardPath)
  };
  try {
    if (api.sendMessage) await api.sendMessage(form, threadID);
    else await message.send(form);
  } catch (err) {
    console.error("[WELCOMECARD] Send error:", err);
  } finally {
    await fs.remove(cardPath).catch(() => {});
  }
}

module.exports = {
  config: {
    name: "welcomecard",
    version: "1.0",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    category: "box chat",
    description: { en: "Mention a member and say welcome to send their welcome card (owner only)" },
    guide: { en: "Chat e lekho: @member welcome\nOr {pn} @member" }
  },

  onStart: async (ctx) => {
    if (ctx.event.isGroup === false) return;
    await run(ctx);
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
