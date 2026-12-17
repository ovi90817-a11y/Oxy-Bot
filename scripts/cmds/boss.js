const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "boss",
    aliases: ["owner", "sumon"],
    version: "1.0",
    author: "Excited Ovi",
    shortDescription: "Boss information",
    longDescription: "Shows boss information",
    category: "info",
    guide: "{pn}boss"
  },

  onStart: async function ({ api, event }) {
    const msg = ` ╭━━━━━━━━━━━━━━━━━━╮
┃ 👑 𝗕𝗢𝗦𝗦 𝗜𝗡𝗙𝗢
╰━━━━━━━━━━━━━━━━━━╯
👤 𝗡𝗮𝗺𝗲 : σxყ 𝗢𝗩𝗜
📘 𝗙𝗮𝗰𝗲𝗯𝗼𝗼𝗸 : 𝗘𝘅𝗰𝗶𝘁𝗲𝗱 𝗢𝘃𝗶
📸 𝗜𝗻𝘀𝘁𝗮𝗴𝗿𝗮𝗺 : @𝗯𝘄𝘁_𝗼𝘃𝗶
🎵 𝗧𝗶𝗸𝗧𝗼𝗸 : @𝗼𝗳𝗰_𝗼𝘃𝗶𝘅
▶️ 𝗬𝗼𝘂𝗧𝘂𝗯𝗲 : @𝗱𝗵𝗻
👥 𝗚𝗖 𝗧𝗧 : @𝗴𝗼𝘄𝗮 𝗺𝗮𝗶𝗿𝗮 𝗱𝗲𝗰𝗶
💬 𝗪𝗵𝗮𝘁𝘀𝗔𝗽𝗽 : 𝟬𝟭𝗫𝗫𝗫𝗫𝗫𝗫𝟵𝟳
╭━━━━━━━━━━━━━━━━━━╮
┃ 💙 𝗬𝗼𝘂𝗿 𝗢𝘃𝗶😗
┃ 👑 𝗕𝗼𝘀𝘀 𝗢𝗳 𝗧𝗵𝗲 𝗕𝗼𝘁
╰━━━━━━━━━━━━━━━━━━╯ `;

    try {
      const cacheDir = path.join(__dirname, "cache");
      const videoPath = path.join(cacheDir, "boss.mp4");
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

      const videoLink = "https://files.catbox.moe/gkv1zd.mp4";

      const res = await axios.get(videoLink, { responseType: "arraybuffer" });
      fs.writeFileSync(videoPath, Buffer.from(res.data));

      api.sendMessage(
        {
          body: msg,
          attachment: fs.createReadStream(videoPath)
        },
        event.threadID,
        () => fs.unlinkSync(videoPath),
        event.messageID
      );
    } catch (e) {
      api.sendMessage(msg, event.threadID, event.messageID);
      console.log("BOSS ERROR:", e.message);
    }
  }
};
