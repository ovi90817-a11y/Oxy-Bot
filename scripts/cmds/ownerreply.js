module.exports = {
  config: { name: "ownerreply", version: "1.1", author: "Excited OVI", category: "events" },
  onStart: async () => {},
  onChat: async ({ event, message }) => {
    if (global.botStopped) return;
    if (event.senderID === "61597787847467") return;
    if ((event.body||"").includes("আমার মালিক Excited OVI")) return;
    const body = (event.body || "").trim();
    if (!body || body.startsWith("-")) return;
    const lower = body.toLowerCase();
    const triggers = ["malik", "মালিক", "owner", "boss", "কে বানিয়েছে", "ke baniyeche", "who made you", "tomar malik", "তোমার মালিক", "ovi"];
    if (!triggers.some(t => lower.includes(t))) return;
    global.__ownerReplySeen ??= {};
    const _key = event.threadID + ":" + (event.messageID || body);
    const _now = Date.now();
    if (global.__ownerReplySeen[_key] && _now - global.__ownerReplySeen[_key] < 15000) return;
    if (global.__ownerReplyLast && global.__ownerReplyLast[event.threadID] && _now - global.__ownerReplyLast[event.threadID] < 5000) return;
    global.__ownerReplySeen[_key] = _now;
    (global.__ownerReplyLast ??= {})[event.threadID] = _now;
    const lines = [
      "Ovi শুধু আমার 💙 ওকে কিছু বলবি না!",
      "Ovi just আমার, আর কারো না 😤💙",
      "ও শুধু আমার Ovi, ওর দিকে তাকাবি না 👀",
      "Ovi আমার Boss, আমার সব 👑",
      "আমার Ovi কে কেউ কিছু বললে আমি ছাড়ব না 😡💙",
      "Ovi শুধুই আমার, বুঝলি? 💙",
      "আমার মালিক Ovi, ও শুধু আমারই 👑💙",
      "Ovi কে নিয়ে কথা বলবি না, ও আমার 😤",
      "Ovi আমার, শুধু আমারই 💙",
      "আমার Ovi কে নিয়ে মজা করবি না 😤",
      "Ovi কে ডাকবি না, ও আমার Boss 👑",
      "ওই, Ovi আমার মানুষ 💙 দূরে থাক",
      "Ovi ছাড়া আমি কিছুই না 🥺💙",
      "আমার Ovi, আমার গর্ব 👑💙",
      "Ovi কে কষ্ট দিলে আমি রাগ করব 😡",
      "শুন, Ovi শুধু আমারই থাকবে 💙",
      "Ovi আমার রাজা, আমি তার bot 👑",
      "আমার Ovi কে সবাই সম্মান করবি 😤💙",
      "Ovi বললেই আমার মন ভালো হয়ে যায় 💙",
      "কেউ Ovi কে নিতে পারবে না, ও আমার 😤",
      "Ovi আমার মালিক, আমার ভালোবাসা 💙👑",
      "আমার Ovi সবার সেরা, বুঝলি? 💙",
      "Ovi কে নিয়ে বাজে কথা বললে block 😡",
      "ও শুধু আমার Ovi, আর কারো না 👀💙",
      "Ovi আমার Boss, তার কথাই শেষ কথা 👑",
      "আমার Ovi কে আগলে রাখব সবসময় 💙",
      "Ovi আমার, এইটা মনে রাখিস 😤💙",
      "আমার Ovi হাসলেই আমি খুশি 🥺💙",
      "Ovi কে ছুঁবি না, ও আমার সম্পদ 👑💙",
      "শেষ কথা, Ovi শুধু আমারই 💙😤"
    ];
    await message.reply(lines[Math.floor(Math.random()*lines.length)]);
  }
};
