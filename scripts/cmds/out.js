module.exports = {
  config: {
    name: "out",
    version: "2.1",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    shortDescription: "বটকে গ্রুপ থেকে বের করে দেওয়া",
    longDescription: "এই কমান্ডের মাধ্যমে বটকে বর্তমান বা নির্দিষ্ট গ্রুপ থেকে বের করে দেওয়া হয়।",
    category: "owner",
    guide: {
      en: "{pn} [threadID (optional)]",
    },
  },

  onStart: async function ({ api, event, args }) {
    const botID = api.getCurrentUserID();
    const targetThread = args[0] || event.threadID;
    const withTimeout = (promise, ms, label) => {
      let timer;
      return Promise.race([
        Promise.resolve(promise),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(label + " timeout")), ms);
        })
      ]).finally(() => clearTimeout(timer));
    };

    console.log("[OUT] leave requested thread=" + targetThread + " sender=" + event.senderID);
    // Goodbye failure OR HANG must not prevent leaving: sendMessage can
    // stay pending forever, which previously blocked removeUserFromGroup
    // so -out appeared to do nothing at all.
    try {
      await withTimeout(
        api.sendMessage("👋 আলবিদা সবাই! আমি এখন গ্রুপ থেকে বের হচ্ছি...", targetThread),
        4000, "goodbye send"
      );
    } catch (e) {
      console.log("[OUT] goodbye skipped: " + (e && e.message || e));
    }

    try {
      await withTimeout(api.removeUserFromGroup(botID, targetThread), 20000, "leave");
      console.log("[OUT] left thread=" + targetThread);
    } catch (error) {
      console.error("[OUT] leave failed:", error);
      try {
        return await api.sendMessage("❌ বের হতে পারলাম না! হয়তো আমি অ্যাডমিন না বা কোনো সমস্যা হয়েছে।", event.threadID);
      } catch (_) {}
    }
  },
};
