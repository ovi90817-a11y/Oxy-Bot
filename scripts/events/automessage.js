module.exports = {
  config: { name: "automessage", version: "1.0", author: "Excited OVI", category: "events" },
  onLoad: async ({ api }) => {
    const messages = {
      8: "🌅 শুভ সকাল সবাইকে! আজকের দিনটা সবার ভালো কাটুক। — JUICE 🎀",
      14: "☀️ শুভ দুপুর! সবাই খাওয়া-দাওয়া করেছো তো? — JUICE 🎀",
      21: "🌙 শুভ রাত্রি সবাইকে! ভালো করে ঘুমাও, কাল আবার কথা হবে। — JUICE 🎀"
    };
    let lastSent = "";
    setInterval(async () => {
      try {
        const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
        const h = now.getHours(), m = now.getMinutes();
        const key = now.toDateString() + "-" + h;
        if (messages[h] && m === 0 && lastSent !== key) {
          lastSent = key;
          const threads = await api.getThreadList(100, null, ["INBOX"]);
          for (const t of threads.filter(x => x.isGroup)) {
            try { await api.sendMessage(messages[h], t.threadID); } catch (e) {}
            await new Promise(r => setTimeout(r, 2000));
          }
        }
      } catch (e) {}
    }, 30000);
  },
  onStart: async () => {}
};
