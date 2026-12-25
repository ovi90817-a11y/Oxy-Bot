module.exports = {
  config: {
    name: "adminmention",
    version: "1.3.2",
    author: "Excited OVI",
    countDown: 0,
    role: 0,
    shortDescription: "Replies angrily when someone tags admins",
    longDescription: "If anyone mentions an admin, bot will angrily reply with random messages.",
    category: "system"
  },

  onStart: async function ({ message }) { return message.reply("ℹ️ Adminmention auto system চালু আছে। কেউ admin-কে mention দিলে bot নিজে reply দেবে।"); },

  onChat: async function ({ event, message }) {
    // Only the owner (+ extra owner) — three stale IDs from the supplied
    // codebase were also being treated as protected admins.
    const adminIDs = ["61596098282639", process.env.BOT_EXTRA_OWNER]
      .filter(Boolean).map(String);

    // Skip if sender is admin
    if (adminIDs.includes(String(event.senderID))) return;

    // যদি কেউ মেনশন দেয়
    const mentionedIDs = event.mentions ? Object.keys(event.mentions).map(String) : [];
    const isMentioningAdmin = adminIDs.some(id => mentionedIDs.includes(id));

    if (!isMentioningAdmin) return;

    // র‍্যান্ডম রাগী রিপ্লাই
    const REPLIES = [
      " ওরে মেনশন দিস না বউ নিয়া চিপায় গেছে 😩🐸",
      "বস এক আবাল তুমারে ডাকতেছে 😂😏",
      " বুকাচুদা তুই মেনশন দিবি না আমার বস রে 🥹",
      "মেনশন দিছস আর বেচে যাবি? দারা বলতাছি 😠",
      "Boss এখন বিজি আছে 😌🥱"
    ];

    const randomReply = REPLIES[Math.floor(Math.random() * REPLIES.length)];
    return message.reply(randomReply);
  }
};
