const axios = require("axios");
const fs = require("fs");
const path = require("path");

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function isImage(buf) {
  if (!buf || buf.length < 5000) return false;
  const jpg = buf[0] === 0xFF && buf[1] === 0xD8;
  const png = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
  const webp = buf.slice(0,4).toString() === "RIFF" && buf.slice(8,12).toString() === "WEBP";
  return jpg || png || webp;
}
// Same Pollinations method as working imggen/texttoimage, plus retry:
// alternate model/size/seed, browser headers, backoff (Render IP gets 429/timeouts).
async function generateImage(prompt) {
  const attempts = [
    { model: "flux",  width: 1024, height: 1024 },
    { model: "flux",  width: 768,  height: 768 },
    { model: "turbo", width: 768,  height: 768 },
    { model: "flux",  width: 768,  height: 768 }
  ];
  let lastErr;
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    try {
      const seed = Math.floor(Math.random() * 1000000);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${a.width}&height=${a.height}&model=${a.model}&nologo=true&seed=${seed}&referrer=juice-bot`;
      const res = await axios.get(url, {
        responseType: "arraybuffer", timeout: 30000, maxRedirects: 5,
        headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Referer": "https://pollinations.ai/" },
        validateStatus: s => s >= 200 && s < 300
      });
      const buf = Buffer.from(res.data);
      if (!isImage(buf)) throw new Error("not an image (" + buf.length + " bytes)");
      return buf;
    } catch (err) {
      lastErr = err;
      console.error(`image attempt ${i+1}/${attempts.length} (${a.model} ${a.width}) failed:`, err.response ? err.response.status : err.message);
      if (i < attempts.length - 1) await sleep(3000 * (i + 1));
    }
  }
  throw lastErr || new Error("image generation failed");
}
async function sendImage(message, prompt, body, prefix) {
  const buf = await generateImage(prompt);
  const dir = path.join(__dirname, "cache");
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${prefix}_${Date.now()}_${Math.floor(Math.random()*9999)}.jpg`);
  fs.writeFileSync(filePath, buf);
  // Cleanup even if the send callback never fires (failed upload),
  // otherwise cache fills with orphaned images on Render's small disk.
  const cleanup = () => { try { fs.unlinkSync(filePath); } catch (e) {} };
  const t = setTimeout(cleanup, 5 * 60 * 1000);
  if (t.unref) t.unref();
  return message.reply({ body, attachment: fs.createReadStream(filePath) },
    () => { clearTimeout(t); cleanup(); });
}

module.exports = {
  config: {
    name: "flux", aliases: [], version: "7.0", author: "Excited OVI",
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
      return await sendImage(message, finalPrompt,
        `🧠 Prompt: ${rawPrompt}${style ? `\n🎨 Style: ${style}` : ""}`, "flux");
    } catch (err) {
      console.error("flux error:", err.message);
      return message.reply("❌ ছবি বানানো যায়নি, server busy। একটু পরে আবার চেষ্টা করো, বা -imggen দিয়ে দেখো।");
    }
  }
};
