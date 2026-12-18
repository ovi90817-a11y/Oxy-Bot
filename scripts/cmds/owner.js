const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "owner",
    version: "1.3.0",
    author: "Excited OVI",
    role: 0,
    shortDescription: "Owner information with image",
    category: "Information",
    guide: "{pn}owner"
  },

  onStart: async function ({ api, event }) {
    const ownerText = `╭─ 👑 Oᴡɴᴇʀ Iɴғᴏ 👑 ─╮
│ 👤 Nᴀᴍᴇ : Excited OVI
│ 🧸 Nɪᴄᴋ : OVI
│ 🎂 Aɢᴇ : 19+
│ 💘 Rᴇʟᴀᴛɪᴏɴ : Sɪɴɢʟᴇ
│ 📚 Eᴅᴜᴄᴀᴛɪᴏɴ : 𝗜𝗻𝘁𝗲𝗿 𝟭𝘀𝘁
│ 🏡 Lᴏᴄᴀᴛɪᴏɴ : 𝗞𝗵𝘂𝗹𝗻𝗮
╰────────────────╯`;

    try {
      const cacheDir = path.join(__dirname, "cache");
      const imgPath = path.join(cacheDir, "boss-video.mp4");
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });


      api.sendMessage(
        {
          body: ownerText,
          attachment: fs.createReadStream(imgPath)
        },
        event.threadID,
        () => {},
        event.messageID
      );
    } catch (e) {
      // pic na asleo lekha ta jeno ase
      api.sendMessage(ownerText + "\n\n[Pic load hoy nai, link check kor]", event.threadID, event.messageID);
      console.log("OWNER ERROR:", e.message);
    }
  }
};
