// Word Guess (hangman): -wordguess, then send letters or the whole word.
const words = [
  ["BANGLADESH", "একটা দেশ"], ["MESSENGER", "Chat app"], ["FOOTBALL", "খেলা"],
  ["COMPUTER", "Machine"], ["ELEPHANT", "প্রাণী"], ["RAINBOW", "আকাশে দেখা যায়"],
  ["CHOCOLATE", "মিষ্টি খাবার"], ["GUITAR", "বাদ্যযন্ত্র"], ["MOUNTAIN", "প্রকৃতি"],
  ["BUTTERFLY", "পোকা"], ["LIBRARY", "বইয়ের জায়গা"], ["AIRPORT", "ভ্রমণ"]
];
function show(g) {
  return [...g.word].map(ch => g.guessed.has(ch) ? ch : "⬜").join(" ");
}
module.exports = {
  config: { name: "wordguess", aliases: ["hangman"], version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Word guess game" }, guide: { en: "{pn}, then send letters" } },
  onStart: async ({ event, message }) => {
    const [word, hint] = words[Math.floor(Math.random() * words.length)];
    global.__wordGuess ??= {};
    global.__wordGuess[event.threadID] = { word, hint, guessed: new Set(), lives: 6 };
    const g = global.__wordGuess[event.threadID];
    await message.reply(`🔤 Word Guess শুরু!\nHint: ${hint}\n${show(g)}\n❤️ ${g.lives}\nএকটা letter লিখো।`);
  },
  onChat: async ({ event, message }) => {
    if (global.botStopped) return;
    const g = global.__wordGuess?.[event.threadID];
    if (!g) return;
    const body = String(event.body || "").trim().toUpperCase();
    if (!/^[A-Z]+$/.test(body)) return;
    if (body.length > 1) {
      if (body === g.word) {
        delete global.__wordGuess[event.threadID];
        return message.reply(`🏆 ঠিক! Word ছিল ${g.word}`);
      }
      return;
    }
    if (g.guessed.has(body)) return;
    g.guessed.add(body);
    if (!g.word.includes(body)) g.lives--;
    if ([...g.word].every(ch => g.guessed.has(ch))) {
      delete global.__wordGuess[event.threadID];
      return message.reply(`🏆 জিতেছো! Word: ${g.word}`);
    }
    if (g.lives <= 0) {
      delete global.__wordGuess[event.threadID];
      return message.reply(`💀 হেরে গেলে! Word ছিল ${g.word}`);
    }
    await message.reply(`${show(g)}\n❤️ ${g.lives}`);
  }
};
