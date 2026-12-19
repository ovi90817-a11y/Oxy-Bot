// Tic-Tac-Toe: -ttt @member, then players send 1-9 to move.
function boardText(b) {
  const cell = i => b[i] === "X" ? "❌" : b[i] === "O" ? "⭕" : ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣"][i];
  return [0,1,2].map(r => [0,1,2].map(c => cell(r*3+c)).join(" ")).join("\n");
}
function winner(b) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,c,d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return b.every(x => x) ? "draw" : null;
}
module.exports = {
  config: { name: "tictactoe", aliases: ["ttt"], version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Tic-Tac-Toe game" }, guide: { en: "{pn} @member, then send 1-9" } },
  onStart: async ({ event, message }) => {
    const mentions = event.mentions || {};
    const opponent = Object.keys(mentions)[0];
    if (!opponent) return message.reply("কাকে challenge করবে তাকে mention দাও। যেমন: -ttt @member");
    global.__ttt ??= {};
    global.__ttt[event.threadID] = { board: Array(9).fill(""), x: String(event.senderID), o: String(opponent), turn: "X",
      names: { X: "Player 1", O: mentions[opponent] } };
    const g = global.__ttt[event.threadID];
    await message.reply(`🎮 Tic-Tac-Toe শুরু!\n❌ vs ⭕ ${mentions[opponent]}\n\n${boardText(g.board)}\n\n❌-এর চাল, 1-9 লিখো।`);
  },
  onChat: async ({ event, message }) => {
    if (global.botStopped) return;
    const g = global.__ttt?.[event.threadID];
    if (!g) return;
    const body = String(event.body || "").trim();
    if (!/^[1-9]$/.test(body)) return;
    const player = g.turn === "X" ? g.x : g.o;
    if (String(event.senderID) !== player) return;
    const i = Number(body) - 1;
    if (g.board[i]) return message.reply("ওই ঘরটা ভরা, অন্য নম্বর দাও।");
    g.board[i] = g.turn;
    const w = winner(g.board);
    if (w) {
      delete global.__ttt[event.threadID];
      return message.reply(`${boardText(g.board)}\n\n${w === "draw" ? "🤝 Draw!" : `🏆 ${w === "X" ? "❌" : "⭕"} জিতেছে!`}`);
    }
    g.turn = g.turn === "X" ? "O" : "X";
    await message.reply(`${boardText(g.board)}\n\n${g.turn === "X" ? "❌" : "⭕"}-এর চাল, 1-9 লিখো।`);
  }
};
