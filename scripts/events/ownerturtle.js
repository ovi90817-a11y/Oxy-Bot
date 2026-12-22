module.exports = {
  config: { name: "ownerturtle", version: "1.0", author: "Excited OVI", category: "events" },
  onStart: async () => {},
  onChat: async ({ event, message }) => {
    if (global.botStopped) return;
    const body = (event.body || "").trim();
    if (body !== "🐢") return;

    const senderID = String(event.senderID || "");
    const botID = String(global.GoatBot?.botID || "");
    if (!senderID || senderID === botID) return;

    const adminBot = (global.GoatBot?.config?.adminBot || []).map(String);
    const owners = ["61596098282639", ...adminBot];
    if (process.env.BOT_EXTRA_OWNER) owners.push(String(process.env.BOT_EXTRA_OWNER));
    if (!owners.includes(senderID)) return;

    // Bot 2/Aliya runs from the same repo with BOT_NICKNAME set.
    const nickNameBot = String(global.GoatBot?.config?.nickNameBot || "");
    const botName = (process.env.BOT_NICKNAME || nickNameBot.includes("𝗔")) ? "Aliya" : "JUICE";

    await message.reply(
      `Assalamu alaikum Sir 🫡🐢\n${botName} active ache, sir. Bolen ki korte pari?`
    );
  }
};
