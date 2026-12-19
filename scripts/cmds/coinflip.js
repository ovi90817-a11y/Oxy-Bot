// Coin flip: -coin / -coin heads / -coin tails
module.exports = {
  config: { name: "coinflip", aliases: ["coin"], version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Coin flip" }, guide: { en: "{pn} [heads|tails]" } },
  onStart: async ({ message, args }) => {
    const guess = String((args && args[0]) || "").toLowerCase();
    const result = Math.random() < 0.5 ? "heads" : "tails";
    let text = `🪙 ${result === "heads" ? "Heads" : "Tails"}!`;
    if (guess === "heads" || guess === "tails") {
      text += guess === result ? "\n🏆 তুমি জিতেছো!" : "\n😅 হেরে গেলে!";
    }
    await message.reply(text);
  }
};
