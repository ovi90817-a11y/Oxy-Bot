// Owner-only: -fixnick sets every group member's nickname to the
// group's own -nickformat if one is set, otherwise the default
// ⎯͢⎯  𝐍𝐚𝐦𝐞🎀 (no @), using each member's real name.
// Fixes nicknames set before the @ was removed. Skips the bot and owner.
const OWNER_ID = "61596098282639";
const BOT_ID = "61597787847467";
const sleep = ms => new Promise(r => setTimeout(r, ms));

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
      try { access = await globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}) || {}; } catch (_) {}
      if (!(access[String(event.threadID)] || []).map(String).includes(String(event.senderID))) return;
    }
    if (event.isGroup === false) return;

    const { applyNickFormat, getGroupNickFormat } = require("./nickformat.js");
    const groupFormat = await getGroupNickFormat(globalData, String(api.getCurrentUserID()), event.threadID);
    const info = await api.getThreadInfo(event.threadID);
    const ids = (info.participantIDs || [])
      .map(String)
      .filter(id => id !== BOT_ID && id !== OWNER_ID);

    await message.reply(`⏳ ${ids.length} jon-er nickname thik korchi...`);

    const nameMap = {};
    for (const u of info.userInfo || []) {
      if (u && u.id && u.name) nameMap[String(u.id)] = u.name;
    }
    let done = 0, failed = 0;
    for (const id of ids) {
      if (global.botStopped) break;
      try {
        let name = nameMap[id];
        if (!name) {
          try {
            const ui = await api.getUserInfo(id);
            name = ui?.[id]?.name || ui?.name;
          } catch (e) {}
        }
        if (!name) name = await usersData.getName(id);
        if (!name) { failed++; continue; }
        await api.changeNickname(applyNickFormat(groupFormat, name), event.threadID, id);
        done++;
      } catch (err) {
        console.error("[FIXNICK] Error:", err);
        failed++;
      }
      await sleep(1500);
    }

    await message.reply(
      `✅ Nickname thik hoye geche: ${done} jon` +
      (failed ? `\n❌ Hoy ni: ${failed} jon (bot admin na thakle hobe na)` : "")
    );
  }
};
