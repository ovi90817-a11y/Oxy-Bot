module.exports = {
  config: {
    name: "supportgc", aliases: ["supportbox"], version: "2.0", author: "Excited OVI",
    countDown: 5, role: 0,
    shortDescription: { en: "Add user to support group" },
    longDescription: { en: "Adds the user to the support group and notifies the owner" },
    category: "supportgc",
    guide: { en: "{pn}" }
  },
  onStart: async function ({ api, event, message }) {
    const supportGroupId = "2253018758534493";
    const adminUID = "61596098282639"; // owner Excited OVI
    const userID = event.senderID;
    let userName = "User";
    try {
      const userInfo = await api.getUserInfo(userID);
      if (userInfo && userInfo[userID] && userInfo[userID].name) userName = userInfo[userID].name;
    } catch (e) { console.error("supportgc userinfo:", e.message); }
    let participantIDs = null;
    try {
      const threadInfo = await api.getThreadInfo(supportGroupId);
      if (threadInfo && Array.isArray(threadInfo.participantIDs)) participantIDs = threadInfo.participantIDs;
    } catch (e) { console.error("supportgc threadinfo:", e.message); }
    if (!participantIDs) {
      // Bot is not in / cannot access the support group anymore
      try { await api.sendMessage(`📌 Support request: ${userName} (ID: ${userID}) support group-এ add হতে চেয়েছে, কিন্তু bot ওই group-এ নেই।`, adminUID); } catch (e) {}
      return message.reply("⚠️ Support group-এ এখন add করা যাচ্ছে না। Owner-কে জানিয়ে দিয়েছি, একটু অপেক্ষা করো।");
    }
    if (participantIDs.map(String).includes(String(userID))) {
      return message.reply(`📌 ${userName}, তুমি আগেই support group-এ আছো। না দেখলে spam/message requests check করো।`);
    }
    api.addUserToGroup(userID, supportGroupId, async (err) => {
      if (err) {
        return message.reply(`⚠️ ${userName}, support group-এ add করা যায়নি। Account private থাকলে বা message request বন্ধ থাকলে এমন হয়।`);
      }
      await message.reply(`✅ ${userName}, তোমাকে support group-এ add করে দিয়েছি।`);
      const note = `📌 New user added to support group: ${userName} (ID: ${userID})`;
      try { await api.sendMessage(note, supportGroupId); } catch (e) {}
      try { await api.sendMessage(note, adminUID); } catch (e) {}
    });
  }
};
