module.exports = {
  config: { name: "start", version: "1.2", author: "Excited OVI", countDown: 3, role: 2, category: "admin", guide: { en: "{pn}start" } },
  onStart: async ({ event, message, globalData }) => {
    if (event.senderID !== "61596098282639") return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    global.botStopped = false;
    try { await globalData.get("botStopped", "data", false); await globalData.set("botStopped", false, "data"); } catch (_) {}
    await message.reply("▶️ Bot আবার চালু হলো!");
  },
  // Bare "stop"/"start" (no prefix), owner only.
  onChat: async ({ event, message, globalData }) => {
    if (event.senderID !== "61596098282639") return;
    const body = (event.body || "").trim().toLowerCase();
    if (body === "stop" && !global.botStopped) {
      global.botStopped = true;
      try { await globalData.get("botStopped", "data", false); await globalData.set("botStopped", true, "data"); } catch (_) {}
      await message.reply("আমাকে বলতে দাও Ovi, ওরা বেশি বলছে 😤");
    } else if (body === "start" && global.botStopped) {
      global.botStopped = false;
    try { await globalData.get("botStopped", "data", false); await globalData.set("botStopped", false, "data"); } catch (_) {}
      await message.reply("▶️ Bot আবার চালু হলো!");
    }
  }
};
