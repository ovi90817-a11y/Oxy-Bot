module.exports.config = {
  name: "work", aliases: ["job", "earn"], version: "1.0", author: "Excited OVI",
  countDown: 5, role: 0,
  shortDescription: "কাজ করে টাকা আয় করো",
  longDescription: "Work and earn money (1 hour cooldown)",
  category: "economy",
  guide: { en: "{pn}" }
};
const JOBS = [
  "🍵 চা-এর দোকানে কাজ করলে", "🛵 খাবার delivery দিলে", "🧑‍💻 Freelancing কাজ করলে",
  "🚕 রিকশা চালালে", "📦 Parcel delivery দিলে", "🎨 ছবি এঁকে বিক্রি করলে",
  "📱 মোবাইল সার্ভিসিং করলে", "🌾 ক্ষেতে কাজ করলে", "🏪 দোকানে বসলে", "🎤 গান গেয়ে শোনালে"
];
module.exports.onStart = async function ({ api, event, usersData }) {
  const { senderID, threadID, messageID } = event;
  const cooldown = 60 * 60 * 1000; // 1 hour
  try {
    const userData = await usersData.get(senderID) || {};
    if (!userData.data) userData.data = {};
    const now = Date.now();
    const lastWork = userData.data.lastWork || 0;
    if (now - lastWork < cooldown) {
      const remaining = cooldown - (now - lastWork);
      const minutes = Math.ceil(remaining / 60000);
      return api.sendMessage(`⏳ তুমি ক্লান্ত! আবার কাজ করতে ${minutes} মিনিট অপেক্ষা করো।`, threadID, messageID);
    }
    const reward = Math.floor(Math.random() * 1300) + 200; // 200-1499
    const job = JOBS[Math.floor(Math.random() * JOBS.length)];
    const currentMoney = userData.data.money ?? 100;
    const newBalance = currentMoney + reward;
    await usersData.set(senderID, { data: { ...userData.data, money: newBalance, lastWork: now } });
    return api.sendMessage(`${job} আর পেলে ${reward}$ 💵\n🏦 নতুন Balance: ${newBalance}$`, threadID, messageID);
  } catch (err) {
    console.error("work error:", err.message);
    return api.sendMessage("❌ কাজ করা যায়নি, আবার চেষ্টা করো।", threadID, messageID);
  }
};
