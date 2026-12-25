// Owner-only: -fixnick sets every group member's nickname to the
// group's own -nickformat if one is set, otherwise the default
// ⎯͢⎯  𝐍𝐚𝐦𝐞🎀 (no @), using each member's real name.
// Fixes nicknames set before the @ was removed. Skips the bot and owner.
const OWNER_ID = "61596098282639";
const BOT_ID = "61597787847467";
const sleep = ms => new Promise(r => setTimeout(r, ms));
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

module.exports = {
  config: {
    name: "fixnick",
    version: "1.3",
    author: "Excited OVI",
    countDown: 10,
    role: 0,
    category: "admin",
    description: { en: "Set all members' nicknames to the ⎯͢⎯ 𝐍𝐚𝐦𝐞🎀 format (owner only)" },
    guide: { en: "{pn} — group-er sob member-er nickname thik kore debe" }
  },

  onStart: async ({ event, api, message, usersData, globalData }) => {
    if (global.botStopped) return;
    if (!(String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) {
      let access = global.__oxyAccess || {};
      access = await withTimeout(globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}), 5000, access) || {};
      if (!(access[String(event.threadID)] || []).map(String).includes(String(event.senderID))) return;
    }
    if (event.isGroup === false) return;

    const { applyNickFormat, getGroupNickFormat } = require("./nickformat.js");
    const groupFormat = await getGroupNickFormat(globalData, String(api.getCurrentUserID()), event.threadID);
    const info = await withTimeout(api.getThreadInfo(event.threadID), 15000, null);
    if (!info || !Array.isArray(info.participantIDs))
      return message.reply("⚠️ Group-er member list paoa jay ni, tai nickname set kora jay ni.");
    const currentBotID = String(api.getCurrentUserID());
    const ids = info.participantIDs
      .map(String)
      // Skip the CURRENT bot account too: filtering only the old bot ID
      // made -fixnick rename the bot itself (seen 2026-12-25 09:51,
      // own-nickname set followed by "Couldn't send.").
      .filter(id => id !== BOT_ID && id !== currentBotID && id !== OWNER_ID
        && !(process.env.BOT_EXTRA_OWNER && id === String(process.env.BOT_EXTRA_OWNER)));

    await message.reply(`⏳ ${ids.length} jon-er nickname thik korchi...`);

    const nameMap = {};
    for (const u of info.userInfo || []) {
      if (u && u.id && u.name) nameMap[String(u.id)] = u.name;
    }
    let done = 0, failed = 0, consecutiveFailed = 0;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (global.botStopped) { failed += ids.length - i; break; }
      // Bot not admin / session blocked: every change fails. Stop after
      // 5 in a row instead of hammering Facebook for the whole group,
      // which is exactly the burst that triggers checkpoints.
      if (consecutiveFailed >= 5) { failed += ids.length - i; break; }
      try {
        let name = nameMap[id];
        if (!name) {
          const ui = await withTimeout(api.getUserInfo(id), 8000, null);
          name = ui?.[id]?.name || ui?.name;
        }
        if (!name && usersData?.getName)
          name = await withTimeout(usersData.getName(id), 5000, null);
        if (!name) { failed++; consecutiveFailed++; continue; }
        const ok = await withTimeout(
          Promise.resolve(api.changeNickname(applyNickFormat(groupFormat, name), event.threadID, id)).then(() => true),
          15000, false);
        if (ok === true) { done++; consecutiveFailed = 0; }
        else { failed++; consecutiveFailed++; }
      } catch (err) {
        console.error("[FIXNICK] Error:", err);
        failed++; consecutiveFailed++;
      }
      if (i < ids.length - 1) await sleep(2000);
    }

    await message.reply(
      `✅ Nickname thik hoye geche: ${done} jon` +
      (failed ? `\n❌ Hoy ni: ${failed} jon (bot admin na thakle hobe na)` : "")
    );
  }
};
