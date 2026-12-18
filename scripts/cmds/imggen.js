const axios = require("axios");
const fs = require("fs");
const path = require("path");
module.exports = {
  config: {
    name: "imgen", aliases: ["imggen","imagine"], version: "2.0", author: "Excited OVI",
    countDown: 10, role: 0,
    shortDescription: "AI image generate",
    longDescription: "Generate AI image via Pollinations (free, no API key)",
    category: "AI-IMAGE",
    guide: { en: "{pn} <prompt>\nExample: {pn} a cat in space" }
  },
  onStart: async function ({ api, event, args, message }) {
    const prompt = args.join(" ").trim();
    if (!prompt) return message.reply("❌ Prompt দাও। Example: imgen a cat in space");
    await message.reply("🖼️ ছবি বানাচ্ছি, একটু অপেক্ষা করো...");
    try {
      const seed = Math.floor(Math.random() * 1000000);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&model=flux&nologo=true&seed=${seed}`;
      const res = await axios.get(url, { responseType: "arraybuffer", timeout: 120000 });
      if (!res.data || res.data.byteLength < 5000) throw new Error("empty image");
      const dir = path.join(__dirname, "cache");
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, `imgen_${Date.now()}.jpg`);
      fs.writeFileSync(filePath, Buffer.from(res.data));
      return message.reply({ body: `✅ Prompt: ${prompt}`, attachment: fs.createReadStream(filePath) },
        () => { try { fs.unlinkSync(filePath); } catch (e) {} });
    } catch (err) {
      console.error("imgen error:", err.message);
      return message.reply("❌ ছবি বানানো যায়নি, আবার চেষ্টা করো।");
    }
  }
};
