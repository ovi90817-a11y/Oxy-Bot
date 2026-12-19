// Rock Paper Scissors vs bot: -rps rock|paper|scissors
const choices = { rock: "🪨 Rock", paper: "📄 Paper", scissors: "✂️ Scissors",
  r: "🪨 Rock", p: "📄 Paper", s: "✂️ Scissors" };
const norm = { r: "rock", p: "paper", s: "scissors" };
module.exports = {
  config: { name: "rps", version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Rock Paper Scissors" }, guide: { en: "{pn} rock | paper | scissors" } },
  onStart: async ({ message, args }) => {
    let user = String((args && args[0]) || "").toLowerCase();
    user = norm[user] || user;
    if (!choices[user]) return message.reply("লিখো: -rps rock / paper / scissors");
    const bot = ["rock", "paper", "scissors"][Math.floor(Math.random() * 3)];
    const beats = { rock: "scissors", paper: "rock", scissors: "paper" };
    const result = user === bot ? "🤝 Draw!" : beats[user] === bot ? "🏆 তুমি জিতেছো!" : "😎 Bot জিতেছে!";
    await message.reply(`তুমি: ${choices[user]}\nBot: ${choices[bot]}\n\n${result}`);
  }
};
