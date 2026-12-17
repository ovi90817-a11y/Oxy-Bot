module.exports = {
  config: { name: "autonick", version: "1.0", author: "Excited OVI", category: "events" },
  onStart: async ({ api, event }) => {
    if (event.logMessageType !== "log:subscribe") return;
    const botID = api.getCurrentUserID();
    const added = (event.logMessageData.addedParticipants || []).map(p => p.userFbId);
    if (added.includes(botID)) {
      try { await api.changeNickname("—͞𝗝 υ ɪ 𝘊𝘌♡︎🎀", event.threadID, botID); } catch (e) {}
    }
  }
};
