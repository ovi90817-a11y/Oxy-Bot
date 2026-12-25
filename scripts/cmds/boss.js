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

    const sendTextOnly = async () => {
      try { await api.sendMessage(msg, event.threadID, event.messageID); }
      catch (e2) { console.error("BOSS ERROR: text fallback also failed:", e2 && e2.message ? e2.message : e2); }
    };
    try {
      const cacheDir = path.join(__dirname, "cache");
      const videoPath = path.join(cacheDir, "boss-video.mp4");
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

      // boss-video.mp4 is not in the repo: createReadStream on a missing
      // file does not throw here, the send rejects later and the old
      // empty callback swallowed it — the card simply never arrived
      // and nothing was logged ("owner command kam kore na").
      let hasVideo = false;
      try { hasVideo = fs.existsSync(videoPath) && fs.statSync(videoPath).size > 0; } catch (_) {}
      if (!hasVideo) {
        console.error("BOSS ERROR: boss-video.mp4 missing/empty, sending text only");
        return sendTextOnly();
      }
      const sent = await Promise.race([
        Promise.resolve(api.sendMessage(
          { body: msg, attachment: fs.createReadStream(videoPath) },
          event.threadID, undefined, event.messageID
        )).then(() => true).catch(err => {
          console.error("BOSS ERROR: video send failed:", err && err.message ? err.message : err);
          return false;
        }),
        new Promise(res => setTimeout(() => res(false), 60000))
      ]);
      if (sent !== true) return sendTextOnly();
    } catch (e) {
      console.error("BOSS ERROR:", e && e.message ? e.message : e);
      return sendTextOnly();
    }
  }
};
