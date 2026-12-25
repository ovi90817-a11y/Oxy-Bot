// Owner toggle for the @everyone welcome message.
// -mention off  -> new member welcome card only, no @everyone message
// -mention on   -> @everyone welcome message again
const OWNER_ID = "61596098282639";
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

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
        const saved = await withTimeout(globalData.get("welcomeEveryoneMention", "data", true), 5000, true);
        if (typeof saved === "boolean") current = saved;
      } catch (_) {}
      return message.reply(
        `@everyone welcome message এখন ${current ? "ON" : "OFF"} আছে।\n-mention off / -mention on লিখো।`
      );
    }
    const on = arg === "on";
    // Save, then read back: this toggle previously replied "OFF হলো"
    // even when the DB write had failed/hung, so it silently came back
    // ON after restart.
    await withTimeout(globalData.get("welcomeEveryoneMention", "data", true), 5000, null); // create key first
    const savedOk = await withTimeout(
      Promise.resolve(globalData.set("welcomeEveryoneMention", on, "data")).then(() => true),
      8000, false);
    const readBack = await withTimeout(globalData.get("welcomeEveryoneMention", "data", true), 5000, null);
    const verified = savedOk === true && readBack === on;
    await message.reply((on
      ? "✅ @everyone welcome message ON হলো।"
      : "🔇 @everyone welcome message OFF হলো। শুধু welcome card যাবে।")
      + (verified ? "" : "\n⚠️ কিন্তু save যাচাই করা যায়নি, restart হলে আগের অবস্থায় ফিরতে পারে। আবার -mention " + arg + " দাও।"));
  }
};
