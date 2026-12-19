// Aviator (1xBet style): -aviator [bet], send "cashout" before it crashes.
module.exports = {
  config: { name: "aviator", version: "1.0", author: "Excited OVI", countDown: 3, role: 0, category: "game",
    description: { en: "Aviator crash game" }, guide: { en: "{pn} [bet], then send cashout" } },

  onStart: async ({ event, message, args, usersData }) => {
    const { threadID, senderID } = event;
    global.__aviator ??= {};
    const key = `${threadID}:${senderID}`;
    if (global.__aviator[key]) return message.reply("✈️ তোমার Aviator ইতিমধ্যে উড়ছে! cashout লিখো।");

    let bet = parseInt((args && args[0]) || "10", 10);
    if (!Number.isFinite(bet) || bet < 1) bet = 10;

    const userData = await usersData.get(senderID);
    let balance = userData?.data?.money ?? 100;
    if (balance < bet) return message.reply(`❌ Balance কম! তোমার balance ${balance}$`);
    balance -= bet;
    await usersData.set(senderID, { data: { ...userData.data, money: balance } });

    const crash = Math.random() < 0.03 ? 1.00
      : Math.min(100, Math.max(1.01, 0.99 / (1 - Math.random())));
    const game = { bet, multiplier: 1.00, crash, timer: null };
    global.__aviator[key] = game;

    await message.reply(`✈️ Aviator উড়লো! Bet ${bet}$\nMultiplier বাড়ছে... crash হওয়ার আগে cashout লিখো!`);

    game.timer = setInterval(async () => {
      game.multiplier *= 1.15 + Math.random() * 0.15;
      if (game.multiplier >= game.crash) {
        clearInterval(game.timer);
        delete global.__aviator[key];
        await message.reply(`💥 Crash! ${game.crash.toFixed(2)}x-এ পড়ে গেল।\n${bet}$ হারালে।`);
        return;
      }
      await message.reply(`✈️ ${game.multiplier.toFixed(2)}x`);
    }, 1500);
  },

  onChat: async ({ event, message, usersData }) => {
    if (global.botStopped) return;
    const body = String(event.body || "").trim().toLowerCase();
    if (!["cashout", "cash", "out"].includes(body)) return;
    const key = `${event.threadID}:${event.senderID}`;
    const game = global.__aviator?.[key];
    if (!game) return;
    clearInterval(game.timer);
    delete global.__aviator[key];
    const win = Math.floor(game.bet * game.multiplier);
    const userData = await usersData.get(event.senderID);
    const balance = (userData?.data?.money ?? 100) + win;
    await usersData.set(event.senderID, { data: { ...userData.data, money: balance } });
    await message.reply(`✅ Cashout ${game.multiplier.toFixed(2)}x!\nজিতলে ${win}$ 💰 Balance ${balance}$`);
  }
};
