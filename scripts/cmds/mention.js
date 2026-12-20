// Owner toggle for the @everyone welcome message.
// -mention off  -> new member welcome card only, no @everyone message
// -mention on   -> @everyone welcome message again
const OWNER_ID = "61596098282639";

module.exports = {
  config: {
    name: "mention",
    version: "1.1",
    author: "Excited OVI",
    countDown: 3,
    role: 2,
    category: "admin",
    description: { en: "Turn the @everyone welcome message off/on (owner only)" },
    guide: { en: "{pn}mention off\n{pn}mention on" }
  },

  onStart: async ({ event, message, args, globalData }) => {
    if (!(String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) {
      return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    }
    const arg = String((args && args[0]) || "").toLowerCase();
    if (arg !== "off" && arg !== "on") {
      let current = true;
      try {
        const saved = await globalData.get("welcomeEveryoneMention", "data", true);
        if (typeof saved === "boolean") current = saved;
      } catch (_) {}
      return message.reply(
        `@everyone welcome message এখন ${current ? "ON" : "OFF"} আছে।\n-mention off / -mention on লিখো।`
      );
    }
    const on = arg === "on";
    try {
      await globalData.get("welcomeEveryoneMention", "data", true); // create key first
      await globalData.set("welcomeEveryoneMention", on, "data");
    } catch (_) {}
    await message.reply(on
      ? "✅ @everyone welcome message ON হলো।"
      : "🔇 @everyone welcome message OFF হলো। শুধু welcome card যাবে।");
  }
};
