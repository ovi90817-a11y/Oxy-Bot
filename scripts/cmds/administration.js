// -administration : explains how a group admin makes the bot a group admin.
// The bot cannot promote itself; a group admin must do it in Messenger settings.
module.exports = {
  config: {
    name: "administration",
    aliases: ["makeadmin", "botadmin"],
    version: "1.0",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    category: "group",
    description: { en: "How to make the bot a group admin" },
    guide: { en: "{pn}" }
  },
  onStart: async ({ event, api, message }) => {
    let mentions = [];
    try {
      const info = await api.getThreadInfo(event.threadID);
      const admins = (info.adminIDs || []).map(a => String(a.id || a));
      const botID = String(api.getCurrentUserID());
      if (admins.includes(botID)) {
        return message.reply("✅ Bot ইতিমধ্যে এই group-এর admin আছে।");
      }
      const nameMap = {};
      for (const u of info.userInfo || []) if (u?.id && u?.name) nameMap[String(u.id)] = u.name;
      mentions = admins
        .filter(id => nameMap[id])
        .slice(0, 5)
        .map(id => ({ id, tag: "@" + nameMap[id] }));
    } catch (e) {}
    const tags = mentions.map(m => m.tag).join(" ");
    await message.reply({
      body:
`👑 Bot-কে group admin বানাতে:
1. Group-এর নামে tap করো
2. Members / সদস্য তালিকায় যাও
3. Bot-এর নামে tap করে "Make admin" দাও

Command দিয়ে bot নিজে admin হতে পারে না, group admin-কেই settings থেকে বানাতে হবে।${tags ? "\n\n" + tags + " please bot-কে admin বানিয়ে দাও 🙏" : ""}`,
      mentions
    });
  }
};
