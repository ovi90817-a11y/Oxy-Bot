// Everyone can see the game list: -gamelist / -gamelst / -games
module.exports = {
  config: {
    name: "gamelist",
    aliases: ["gamelst", "games"],
    version: "1.0",
    author: "Excited OVI",
    countDown: 3,
    role: 0,
    category: "game",
    description: { en: "Show all games (everyone)" },
    guide: { en: "{pn}" }
  },
  onStart: async ({ message }) => {
    await message.reply(
`🎮 সব Game 🎮

✈️ -aviator [bet] — plane উড়বে, u লিখলে cashout
💣 -mines [bet] — 1-25 নম্বর বাছো, u = cashout
🃏 -bj [bet] — Blackjack, hit / stand
🎰 -slot [bet] — Slot machine
🎲 -dice [কয়টা] — Dice ফেলো
🪙 -coin — Coin flip
❌⭕ -ttt @member — Tic-Tac-Toe, 1-9 লিখো
✊ -rps rock/paper/scissors
🔤 -wordguess — শব্দ আন্দাজ করো
🎯 -guessnumber — নম্বর আন্দাজ করো
🧠 -quiz bn / -quiz en — Quiz
⚽ -ffqz — Free Fire quiz
🎲 -ludo — Ludo খেলো
🧮 -math — অঙ্কের খেলা
😈 -truth / -dare — Truth or Dare

💰 Balance দেখতে: -balance`
    );
  }
};
