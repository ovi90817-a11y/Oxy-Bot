const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "aniinfo",
    aliases: ["animeinfo", "a-info"],
    version: "1.0",
    author: "nexo_here",
    countDown: 0,
    role: 0,
    description: "Get anime information using Jikan API",
    category: "anime",
    guide: {
      en: "{pn} [anime name] — shows anime details using Jikan API"
    }
  },

  onStart: async function ({ api, event, args }) {
    const query = args.join(" ");
    if (!query) {
      return api.sendMessage("❗ Anime name missing. Try: aniinfo demon slayer", event.threadID);
    }

    try {
      const res = await axios.get(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=1`, { timeout: 20000, headers: { 'User-Agent': 'JUICE-Bot/1.0' } });
      const anime = res.data.data[0];

      if (!anime) return api.sendMessage("❌ No results found.", event.threadID);

      const {
        title,
        title_english,
        type,
        episodes,
        status,
        score,
        aired,
        synopsis,
        images,
        genres,
        url
      } = anime;

      const msg = `🎬 Title: ${title_english || title}
📺 Type: ${type}
📊 Score: ${score || "?"}/10
📡 Status: ${status}
🎞 Episodes: ${episodes || "?"}
📅 Aired: ${aired.string || "?"}
🎭 Genres: ${genres.map(g => g.name).join(", ")}

📝 Description:
${synopsis?.substring(0, 400) || "No synopsis found."}...

🔗 ${url}`;

      try {
        const imageURL = images.jpg.large_image_url;
        const imgData = (await axios.get(imageURL, { responseType: "arraybuffer", timeout: 20000 })).data;
        const filePath = path.join(__dirname, "tmp", `aniinfo_${Date.now()}.jpg`);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, imgData);
        api.sendMessage({ body: msg, attachment: fs.createReadStream(filePath) }, event.threadID, () => { try{fs.unlinkSync(filePath)}catch(e){} }, event.messageID);
      } catch (e) {
        api.sendMessage(msg, event.threadID, event.messageID);
      }

    } catch (err) {
      console.error(err);
      api.sendMessage("⚠️ Anime তথ্য আনা যাচ্ছে না, একটু পরে আবার চেষ্টা করো।", event.threadID);
    }
  }
};