const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "boss",
    aliases: [],
    version: "1.0",
    author: "Excited OVI",
    shortDescription: "Boss information",
    longDescription: "Shows boss information",
    category: "info",
    guide: "{pn}boss"
  },

  onStart: async function ({ api, event }) {
    const msg = `╭─ 👑 Oᴡɴᴇʀ Iɴғᴏ 👑 ─╮
│ 👤 Nᴀᴍᴇ : Excited OVI
│ 🧸 Nɪᴄᴋ : OVI
│ 🎂 Aɢᴇ : 19+
│ 💘 Rᴇʟᴀᴛɪᴏɴ : Sɪɴɢʟᴇ
│ 📚 Eᴅᴜᴄᴀᴛɪᴏɴ : 𝗜𝗻𝘁𝗲𝗿 𝟭𝘀𝘁
│ 🏡 Lᴏᴄᴀᴛɪᴏɴ : 𝗞𝗵𝘂𝗹𝗻𝗮
╰────────────────╯`;

    try {
      const cacheDir = path.join(__dirname, "cache");
      const videoPath = path.join(cacheDir, "boss-video.mp4");
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });


      api.sendMessage(
        {
          body: msg,
          attachment: fs.createReadStream(videoPath)
        },
        event.threadID,
        () => {},
        event.messageID
      );
    } catch (e) {
      api.sendMessage(msg, event.threadID, event.messageID);
      console.log("BOSS ERROR:", e.message);
    }
  }
};
