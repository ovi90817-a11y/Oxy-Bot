module.exports = {
  config: { name: "stop", version: "1.0", author: "Excited OVI", countDown: 3, role: 2, category: "admin", guide: { en: "{pn}stop" } },
  onStart: async ({ event, message }) => {
    if (event.senderID !== "61596098282639") return message.reply("⛔ শুধু মালিক Excited OVI এটা করতে পারবে।");
    global.botStopped = true;
    await message.reply("⏸️ Bot থেমে গেল। চালু করতে -start লেখো।");
  }
};
