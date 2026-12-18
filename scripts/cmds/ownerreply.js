module.exports = {
  config: { name: "ownerreply", version: "1.0", author: "Excited OVI", category: "events" },
  onStart: async () => {},
  onChat: async ({ event, message }) => {
    if (global.botStopped) return;
    if (event.senderID === "61597787847467") return;
    if ((event.body||"").includes("আমার মালিক Excited OVI")) return;
    const body = (event.body || "").trim();
    if (!body || body.startsWith("-")) return;
    const lower = body.toLowerCase();
    const triggers = ["malik", "মালিক", "owner", "boss", "কে বানিয়েছে", "ke baniyeche", "who made you", "tomar malik", "তোমার মালিক"];
    if (!triggers.some(t => lower.includes(t))) return;
    await message.reply(
`👑 আমার মালিক Excited OVI 👑
━━━━━━━━━━━━━━
👤 Name: Excited OVI
📸 Instagram: @ofc_ovi
🎵 TikTok: @ofc_ovix
📱 WhatsApp: 01930177797
━━━━━━━━━━━━━━
তিনিই আমাকে বানিয়েছেন, তিনিই আমার Boss! 💙`);
  }
};
