module.exports = {
  config: {
    name: "oxykk",
    version: "1.0",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    shortDescription: "Kick all group members one by one",
    longDescription: "Owner only. Kicks all members except bot and owner.",
    category: "admin",
    guide: "{pn}oxykk"
  },
  onStart: async function ({ api, event, threadsData }) {
    const threadID = event.threadID;
    const botID = api.getCurrentUserID();
    const ownerID = "61596098282639";
    let threadInfo;
    try { threadInfo = await api.getThreadInfo(threadID); } catch (e) { return api.sendMessage("Group info পাইনি।", threadID); }
    if (!threadInfo.isGroup) return api.sendMessage("এটা group না।", threadID);
    const adminIDs = (threadInfo.adminIDs || []).map(a => a.id || a);
    if (!adminIDs.includes(botID)) return api.sendMessage("আগে bot-কে group admin দাও।", threadID);
    const members = (threadInfo.participantIDs || []).filter(id => id !== botID && id !== ownerID);
    await api.sendMessage(`শুরু করছি, ${members.length} জনকে kick করব...`, threadID);
    let done = 0, fail = 0;
    for (const id of members) {
      try { await api.removeUserFromGroup(id, threadID); done++; } catch (e) { fail++; }
      await new Promise(r => setTimeout(r, 1500));
    }
    return api.sendMessage(`শেষ। Kick হয়েছে ${done} জন, হয়নি ${fail} জন।`, threadID);
  }
};
