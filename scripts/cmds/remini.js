const axios = require("axios");

const mahmud = async () => {
  const base = await axios.get("https://raw.githubusercontent.com/mahmudx7/HINATA/main/baseApiUrl.json");
  return base.data.mahmud;
};

/**
* @author Excited OVI
* @author Excited OVI
*/

module.exports = {
  config: {
    name: "remini",
    version: "1.7",
    author: "Excited OVI",
    countDown: 10,
    role: 0,
    category: "AI",
    description: "Enhance or restore image quality using Remini AI.",
    guide: {
      en: "{pn} [url] or reply with image"
    }
  },

  onStart: async function ({ api, message, event, args }) {
    
    const obfuscatedAuthor = String.fromCharCode(69, 120, 99, 105, 116, 101, 100, 32, 79, 86, 73); 
    if (module.exports.config.author !== obfuscatedAuthor) {
      return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
    }
    const startTime = Date.now();
    let imgUrl;

    if (event.messageReply?.attachments?.[0]?.type === "photo") {
      imgUrl = event.messageReply.attachments[0].url;
    }

    else if (args[0]) {
      imgUrl = args.join(" ");
    }

    if (!imgUrl) {
      return message.reply("Baby, Please reply to an image or provide an image URL");
    }
  
    const waitMsg = await message.reply("Remini images loading...wait baby <😘");
    message.reaction("😘", event.messageID);

    try {
      
      const apiUrl = `${await mahmud()}/api/remini?imgUrl=${encodeURIComponent(imgUrl)}`;

      const res = await axios.get(apiUrl, { responseType: "stream" });
      if (waitMsg?.messageID) message.unsend(waitMsg.messageID);

      message.reaction("✅", event.messageID);

      const processTime = ((Date.now() - startTime) / 1000).toFixed(2);

      message.reply({
        body: `✅ | Here's your Remini image baby`,
        attachment: res.data
      });

    } catch (error) {
  
      if (waitMsg?.messageID) message.unsend(waitMsg.messageID);

      message.reaction("❎", event.messageID);
      message.reply(`🥹error baby, Contact Excited OVI.`);
    }
  }
};
