module.exports = {
  config: {
    name: "supportgc", aliases: ["supportbox"], version: "3.0", author: "Excited OVI",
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
    const safeReply = async (body) => {
      try { return await message.reply(body); }
      catch (e) { try { return await api.sendMessage(body, event.threadID); } catch (e2) {} }
    };
    const notifyOwner = async (text) => {
      try { await api.sendMessage(text, adminUID); } catch (e) { console.error("supportgc notify:", e.message); }
    };
    // FCA methods may be promise- or callback-style; support both, with timeout
    const callApi = (fn, ...args) => new Promise((resolve) => {
      if (typeof fn !== "function") return resolve(null);
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      const timer = setTimeout(() => finish(null), 15000);
      try {
        const r = fn(...args, (err, data) => { clearTimeout(timer); finish(err ? null : (data !== undefined ? data : true)); });
        if (r && typeof r.then === "function")
          r.then(v => { clearTimeout(timer); finish(v); }).catch(() => { clearTimeout(timer); finish(null); });
      } catch (e) { clearTimeout(timer); finish(null); }
    });

    try {
      let userName = "User";
      const userInfo = await callApi(api.getUserInfo, userID);
      if (userInfo && userInfo[userID] && userInfo[userID].name) userName = userInfo[userID].name;

      const threadInfo = await callApi(api.getThreadInfo, supportGroupId);
      const participantIDs = threadInfo && Array.isArray(threadInfo.participantIDs)
        ? threadInfo.participantIDs : null;

      if (!participantIDs) {
        await notifyOwner(`📌 Support request: ${userName} (ID: ${userID}) support group-এ add হতে চেয়েছে, কিন্তু bot ওই group-এ নেই / access পাচ্ছে না।`);
        return safeReply("⚠️ Support group-এ এখন add করা যাচ্ছে না। Owner-কে জানিয়ে দিয়েছি, একটু অপেক্ষা করো।");
      }
      if (participantIDs.map(String).includes(String(userID)))
        return safeReply(`📌 ${userName}, তুমি আগেই support group-এ আছো। না দেখলে spam/message requests check করো।`);
      if (typeof api.addUserToGroup !== "function") {
        await notifyOwner(`📌 Support request: ${userName} (ID: ${userID}) — addUserToGroup API নেই।`);
        return safeReply("⚠️ Support group-এ এখন add করা যাচ্ছে না। Owner-কে জানিয়ে দিয়েছি।");
      }
      const added = await callApi(api.addUserToGroup, userID, supportGroupId);
      if (!added) {
        await notifyOwner(`📌 Support request: ${userName} (ID: ${userID})-কে support group-এ add করা যায়নি।`);
        return safeReply(`⚠️ ${userName}, support group-এ add করা যায়নি। Account private থাকলে বা message request বন্ধ থাকলে এমন হয়। Owner-কে জানিয়ে দিয়েছি।`);
      }
      await safeReply(`✅ ${userName}, তোমাকে support group-এ add করে দিয়েছি।`);
      const note = `📌 New user added to support group: ${userName} (ID: ${userID})`;
      try { await api.sendMessage(note, supportGroupId); } catch (e) {}
      await notifyOwner(note);
    } catch (err) {
      console.error("supportgc fatal:", err.message);
      await notifyOwner(`📌 Support request (ID: ${userID}) — error: ${err.message}`);
      return safeReply("⚠️ Support group-এ এখন add করা যাচ্ছে না। Owner-কে জানিয়ে দিয়েছি, একটু অপেক্ষা করো।");
    }
  }
};
