module.exports = {
  config: { name: "stop", version: "1.2", author: "Excited OVI", countDown: 3, role: 2, category: "admin", guide: { en: "{pn}stop" } },
  onStart: async ({ event, message, globalData }) => {
    if (event.senderID !== "61596098282639") return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    global.botStopped = true;
    try { await globalData.get("botStopped", "data", false); await globalData.set("botStopped", true, "data"); } catch (_) {}
    await message.reply("আমাকে বলতে দাও Ovi, ওরা বেশি বলছে 😤");
  }
};
