const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "pastebin",
    aliases: ["bin"],
    version: "1.4",
    author: "NeoKEX", // Don't try to change the author name otherwise I'll fvckyourmom
    countDown: 5,
    role: 0,
    shortDescription: "Upload a command's code to Pastebin.",
    longDescription: "Uploads the raw source code of any command to a Pastebin service and returns the raw link.",
    category: "utility",
    guide: "{pn} <commandName}"
  },

  onStart: async function ({ api, event, args, message }) {
    // Copyright: NeoKEX
    const encodedAuthor = 'TmVvS0VY'; 
    const correctAuthor = Buffer.from(encodedAuthor, 'base64').toString('utf8');

    if (this.config.author !== correctAuthor) {
      return message.reply("❌ | The author name has been changed. This command will not work.");
    }

    const cmdName = args[0];
    if (!cmdName) {
      return message.reply("❌ | Please provide the command name to upload.");
    }

    const cmdPath = path.join(__dirname, `${cmdName}.js`);

    if (!fs.existsSync(cmdPath) || !cmdPath.startsWith(__dirname)) {
      return message.reply(`❌ | Command "${cmdName}" not found in this folder.`);
    }

    try {
      const code = fs.readFileSync(cmdPath, "utf8");
      
      let raw = null;
      try {
        const r = await axios.post("https://paste.rs", code, { headers: { "Content-Type": "text/plain" }, timeout: 20000 });
        if (typeof r.data === "string" && r.data.startsWith("http")) raw = r.data.trim();
      } catch (e) {}
      if (!raw) {
        const r2 = await axios.post("https://dpaste.org/api/", new URLSearchParams({ content: code, format: "url" }).toString(), { headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: 20000 });
        if (typeof r2.data === "string" && r2.data.startsWith("http")) raw = r2.data.trim() + "raw";
      }
      if (raw) {
        return message.reply(`✅ | Raw source code link for "${cmdName}.js":\n🔗 Raw Link: ${raw}`);
      } else {
        return message.reply("⚠️ Upload করা যাচ্ছে না, পরে আবার চেষ্টা করো।");
      }
    } catch (error) {
      console.error(error);
      return message.reply("⚠️ Upload করা যাচ্ছে না, পরে আবার চেষ্টা করো।");
    }
  }
};
