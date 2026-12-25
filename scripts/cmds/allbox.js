const moment = require("moment-timezone");
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}
const safeSend = (api, msg, threadID) =>
  Promise.resolve(api.sendMessage(msg, threadID)).catch(() => {});

module.exports = {
  config: {
    name: "allbox",
    version: "1.1.0",
    author: "Excited OVI",
    countDown: 60,
    role: 2,
    shortDescription: "Manage all joined groups",
    longDescription: "List all groups and reply with a number (or join + number) to join that group, or reply to Ban, Unban, Delete data, or remove the bot",
    category: "box chat",
    usages: "[page number/all]",
  },

  onStart: async function ({ event, api, commandName }) {
    const { threadID, messageID } = event;

    try {
      const dataThreads = await withTimeout(api.getThreadList(100, null, ["INBOX"]), 30000, null);
      if (!Array.isArray(dataThreads)) return safeSend(api, "Error fetching group list.", threadID);
      const groups = dataThreads.filter(thread => thread.isGroup);
      if (!groups.length) return api.sendMessage("There are currently no groups!", threadID);

      // Sort groups by messageCount descending
      groups.sort((a, b) => b.messageCount - a.messageCount);

      let msg = "🎭 GROUP LIST 🎭\n\n";
      const groupid = [];
      const groupName = [];

      groups.forEach((g, i) => {
        msg += `${i + 1}. ${g.name}\n🔰TID: ${g.threadID}\n💌MessageCount: ${g.messageCount}\n\n`;
        groupid.push(g.threadID);
        groupName.push(g.name);
      });

      msg += "Reply to this message with:\n• number or 'join <number>' — join that group\n• <ban | unban | del | out> + number or 'all'";

      api.sendMessage(msg, threadID, (err, info) => {
        if (err || !info || !info.messageID) return;
        global.GoatBot.onReply.set(info.messageID, {
          commandName,
          messageID: info.messageID,
          author: event.senderID,
          groupid,
          groupName,
          unsendTimeout: setTimeout(() => { Promise.resolve(api.unsendMessage(info.messageID)).catch(() => {}); }, 60000)
        });
      }, messageID);

    } catch (error) {
      console.error(error);
      safeSend(api, "Error fetching group list.", threadID);
    }
  },

  onReply: async function ({ event, Reply, api, threadsData }) {
    const { author, groupid, groupName, messageID } = Reply;
    if (String(event.senderID) !== String(author)) return;

    const args = event.body.trim().toLowerCase().split(/\s+/);
    clearTimeout(Reply.unsendTimeout);

    // Just a number (or a group TID), or "join <number>", adds the sender to that group.
    let action = args[0];
    let target = args[1];
    if (/^\d+$/.test(args[0]) && args.length === 1) {
      action = "join";
      target = args[0];
    }

    // Resolve target to a list index: a TID from the list, or a 1-based number.
    const tidIndex = groupid.findIndex(id => String(id) === String(target));
    const index = tidIndex !== -1 ? tidIndex : parseInt(target) - 1;

    if (!["join", "ban", "unban", "del", "out"].includes(action)) {
      return api.sendMessage("Invalid action. Reply with a number to join, or use: join, ban, unban, del, out", event.threadID);
    }

    if (target === "all" && action !== "join") {
      for (let i = 0; i < groupid.length; i++) {
        await processGroup(action, i);
      }
      return api.sendMessage(`✅ ${action.toUpperCase()} executed on all groups.`, event.threadID);
    } else {
      if (isNaN(index) || index < 0 || index >= groupid.length) return api.sendMessage("Invalid number!", event.threadID);
      await processGroup(action, index);
    }

    async function processGroup(act, i) {
      const idgr = groupid[i];
      const gName = groupName[i];
      // Old code used global.GoatBot.Threads / global.data (GoatBot v1
      // globals that do not exist here), so ban/unban/del crashed and
      // join-by-number was the only action that could work.
      try {
        if (act === "join") {
          const ok = await withTimeout(
            Promise.resolve(api.addUserToGroup(event.senderID, idgr)).then(() => true),
            20000, false);
          await safeSend(api, ok === true
            ? `✅ তোমাকে add করা হয়েছে: ${gName}`
            : `❌ Add করা যায়নি: ${gName} (হয়তো আগেই আছো, বা group-এ approval লাগবে)`, event.threadID);
        }
        else if (act === "ban") {
          await withTimeout(threadsData.set(idgr, {
            status: true, reason: "allbox",
            date: moment.tz("Asia/Dhaka").format("DD/MM/YYYY HH:mm:ss")
          }, "banned"), 10000, null);
          await safeSend(api, `✅ Banned: ${gName}`, event.threadID);
        }
        else if (act === "unban") {
          await withTimeout(threadsData.set(idgr, { status: false }, "banned"), 10000, null);
          await safeSend(api, `✅ Unbanned: ${gName}`, event.threadID);
        }
        else if (act === "del") {
          await withTimeout(threadsData.set(idgr, {}, "data"), 10000, null);
          await safeSend(api, `✅ Data deleted: ${gName}`, event.threadID);
        }
        else if (act === "out") {
          const ok = await withTimeout(
            Promise.resolve(api.removeUserFromGroup(api.getCurrentUserID(), idgr)).then(() => true),
            20000, false);
          await safeSend(api, ok === true
            ? `✅ Bot removed from: ${gName}`
            : `❌ Bot remove করা যায়নি: ${gName}`, event.threadID);
        }
      } catch (err) {
        console.error("[ALLBOX]", act, err && err.message ? err.message : err);
        await safeSend(api, `❌ ${act} করা যায়নি: ${gName}`, event.threadID);
      }
    }

    Promise.resolve(api.unsendMessage(messageID)).catch(() => {});
  }
};
