const axios = require("axios");
const fs = require("fs");
const path = require("path");

const mahmud = async () => {
  const base = await axios.get(
    "https://raw.githubusercontent.com/mahmudx7/HINATA/main/baseApiUrl.json"
  );
  return base.data.mahmud;
};

/**
 * @author Excited OVI
 * @author Excited OVI
 */

module.exports = {
  config: {
    name: "kiss2",
    aliases: ["k2"],
    version: "1.7",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    longDescription: "Generate anime-style kiss image",
    category: "love",
    guide: "{pn} @mention"
  },

  onStart: async function ({ message, event, api }) {
    try {
      const obfuscatedAuthor = String.fromCharCode(69, 120, 99, 105, 116, 101, 100, 32, 79, 86, 73);
      if (module.exports.config.author.trim() !== obfuscatedAuthor) {
        return api.sendMessage(
          "❌ | You are not authorized to change the author name.",
          event.threadID,
          event.messageID
        );
      }

      const mention = Object.keys(event.mentions || {});
      const replyID = event.type === "message_reply" ? event.messageReply?.senderID : null;
      if (mention.length === 0 && !replyID) {
        return message.reply("Please mention someone to kiss 💋");
      }

      const senderID = event.senderID;
      const targetID = mention[0] || replyID;
      const owners=(global.GoatBot?.config?.adminBot||[]).map(String);
      if (owners.includes(String(targetID)) && !owners.includes(String(senderID))) return message.reply("😤 আমার boss-কে kiss দেওয়া যাবে না!");

      const base = await mahmud();
      const apiURL = `${base}/api/kiss`;

      const response = await axios.post(
        apiURL,
        { senderID, targetID },
        { responseType: "arraybuffer" }
      );

      const imgPath = path.join(
        __dirname,
        `kiss_${senderID}_${targetID}.png`
      );
      fs.writeFileSync(imgPath, Buffer.from(response.data, "binary"));

      message.reply({
        body: "💋 Here’s your kiss image!",
        attachment: fs.createReadStream(imgPath)
      });

      setTimeout(() => {
        if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
      }, 10000);

    } catch (err) {
      console.error("Error in kiss command:", err.message || err);
      message.reply("🥹 error, contact Excited OVI.");
    }
  }
};
