// Dice: -dice / -dice 2 / -dice 20
module.exports = {
  config: { name: "dice", version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Roll dice" }, guide: { en: "{pn} [count]" } },
  onStart: async ({ message, args }) => {
    let n = parseInt((args && args[0]) || "1", 10);
    if (!Number.isFinite(n) || n < 1) n = 1;
    n = Math.min(n, 10);
    const faces = ["⚀","⚁","⚂","⚃","⚄","⚅"];
    const rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
    await message.reply(`🎲 ${rolls.map(r => faces[r - 1]).join(" ")}\nমোট: ${rolls.reduce((a, b) => a + b, 0)}`);
  }
};
