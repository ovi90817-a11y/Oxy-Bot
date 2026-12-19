// Truth or Dare: -truth / -dare / -tod
const truths = [
  "তোমার সবচেয়ে বড় ভয় কী?",
  "শেষ কবে মিথ্যা বলেছো, কেন?",
  "Group-এর কাকে সবচেয়ে বেশি পছন্দ করো?",
  "তোমার সবচেয়ে লজ্জার মুহূর্ত কোনটা?",
  "কার crush ছিল তোমার, এখনো আছে?",
  "সবচেয়ে বাজে অভ্যাস কোনটা তোমার?",
  "টাকা পেলে প্রথমে কী কিনবে?",
  "কাকে সবচেয়ে বেশি miss করো?"
];
const dares = [
  "নিজের একটা funny selfie group-এ দাও।",
  "শেষ message-টা জোরে পড়ে voice পাঠাও।",
  "এক মিনিট ধরে শুধু emoji দিয়ে কথা বলো।",
  "নিজের nickname নিজেই বদলে funny নাম দাও।",
  "Group-এর একজনকে mention দিয়ে প্রশংসা করো।",
  "একটা গানের দুই লাইন গেয়ে voice পাঠাও।",
  "তোমার gallery-র শেষ ছবিটা পাঠাও।",
  "পরের ৫টা message-এ প্রতিটায় 😂 দাও।"
];
module.exports = {
  config: { name: "truthordare", aliases: ["tod", "truth", "dare"], version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Truth or Dare" }, guide: { en: "{pn} / -truth / -dare" } },
  onStart: async ({ message, event }) => {
    const body = String(event.body || "").toLowerCase();
    let type = body.includes("dare") ? "dare" : body.includes("truth") ? "truth" : Math.random() < 0.5 ? "truth" : "dare";
    const list = type === "truth" ? truths : dares;
    const pick = list[Math.floor(Math.random() * list.length)];
    await message.reply(type === "truth" ? `🤔 Truth:\n${pick}` : `🔥 Dare:\n${pick}`);
  }
};
