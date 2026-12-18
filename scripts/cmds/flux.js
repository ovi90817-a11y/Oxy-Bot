const axios = require("axios");
const fs = require("fs");
const path = require("path");
module.exports = {
  config: {
    name: "flux", aliases: [], version: "6.0", author: "Excited OVI",
    countDown: 10, role: 0,
    shortDescription: "AI image generate (Flux)",
    longDescription: "Generate AI images with style options via Pollinations (free, no API key)",
    category: "AI-IMAGE",
    guide: { en: "{pn} <prompt> | [style]\nExample: {pn} a lion in desert | realistic" }
  },
  onStart: async function ({ message, args }) {
    if (!args[0]) return message.reply("❗ Prompt দাও।\nExample: flux a lion in jungle | realistic");
    const input = args.join(" ").split("|");
    const rawPrompt = input[0].trim();
    const style = (input[1] || "").trim().toLowerCase();
    const styleMap = {
      realistic: "photorealistic, ultra-detailed, 8K, natural lighting",
      anime: "anime style, vibrant colors, cel shading, highly detailed",
      fantasy: "fantasy art, magical aura, dramatic lighting",
      cyberpunk: "cyberpunk, neon lights, futuristic city",
      cartoon: "cartoon style, bold outlines, bright colors, 2D animation",
      portrait: "portrait photography, close-up, studio lighting"
    };
    const finalPrompt = styleMap[style] ? `${rawPrompt}, ${styleMap[style]}` : rawPrompt;
    await message.reply("🖼️ ছবি বানাচ্ছি, একটু অপেক্ষা করো...");
    try {
      const seed = Math.floor(Math.random() * 1000000);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=1024&height=1024&model=flux&nologo=true&seed=${seed}`;
      const res = await axios.get(url, { responseType: "arraybuffer", timeout: 120000 });
      if (!res.data || res.data.byteLength < 5000) throw new Error("empty image");
      const dir = path.join(__dirname, "cache");
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, `flux_${Date.now()}.jpg`);
      fs.writeFileSync(filePath, Buffer.from(res.data));
      return message.reply({
        body: `🧠 Prompt: ${rawPrompt}${style ? `\n🎨 Style: ${style}` : ""}`,
        attachment: fs.createReadStream(filePath)
      }, () => { try { fs.unlinkSync(filePath); } catch (e) {} });
    } catch (err) {
      console.error("flux error:", err.message);
      return message.reply("❌ ছবি বানানো যায়নি, আবার চেষ্টা করো।");
    }
  }
};
