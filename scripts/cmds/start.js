module.exports = {
  config: { name: "start", version: "1.0", author: "Excited OVI", countDown: 3, role: 2, category: "admin", guide: { en: "{pn}start" } },
  onStart: async ({ event, message }) => {
    if (event.senderID !== "61596098282639") return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    global.botStopped = false;
    await message.reply("▶️ Bot আবার চালু হলো!");
  },
  // Bare "stop"/"start" (no prefix), owner only.
  onChat: async ({ event, message }) => {
    if (event.senderID !== "61596098282639") return;
    const body = (event.body || "").trim().toLowerCase();
    if (body === "stop" && !global.botStopped) {
      global.botStopped = true;
      await message.reply("⏸️ Bot থেমে গেল। Ovi কে বলো start করতে।");
    } else if (body === "start" && global.botStopped) {
      global.botStopped = false;
      await message.reply("▶️ Bot আবার চালু হলো!");
    }
  }
};
