// Owner only: -removemoney @member amount
const OWNER_ID = "61596098282639";
module.exports = {
  config: {
    name: "removemoney",
    aliases: ["takemoney", "cutmoney"],
    version: "1.0",
    author: "Excited OVI",
    countDown: 3,
    role: 2,
    category: "economy",
    description: { en: "Remove virtual money from a user (owner only)" },
    guide: { en: "{pn} @member amount" }
  },
  onStart: async ({ event, message, args, usersData }) => {
    if (String(event.senderID) !== OWNER_ID) return;
    const targetID = Object.keys(event.mentions || {})[0] || args?.[0];
    const amount = Number(args?.[args.length - 1]);
    if (!targetID || !/^\d{6,}$/.test(String(targetID)) || !Number.isFinite(amount) || amount <= 0) {
      return message.reply("এভাবে লিখো: -removemoney @member 500");
    }
    const userData = await usersData.get(targetID);
    const current = Number(userData?.data?.money ?? 100);
    const next = Math.max(0, current - amount);
    await usersData.set(targetID, { data: { ...userData.data, money: next } });
    await message.reply(`✅ ${amount}$ কমানো হয়েছে।\nআগে ছিল ${current}$, এখন ${next}$`);
  }
};
