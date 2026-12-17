module.exports = {
  config: { name: "stopbot", version: "1.0", author: "Excited OVI", category: "events" },
  onStart: async () => {},
  onChat: async ({ event, message }) => {
    if (event.senderID !== "61596098282639") return;
    const body = (event.body || "").trim().toLowerCase();
    if (body === "stop" || body === "-stop") {
      global.botStopped = true;
      await message.reply("⏸️ Bot থেমে গেল। চালু করতে start লেখো।");
    } else if (body === "start" || body === "-start") {
      global.botStopped = false;
      await message.reply("▶️ Bot আবার চালু হলো!");
    }
  }
};
