const axios = require("axios");
const fs = require("fs");
const path = require("path");
module.exports = {
  config: {
    name: "aniinfo",
    aliases: ["animeinfo", "a-info"],
    version: "2.0",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    description: "Get anime information (Kitsu/AniList/Jikan)",
    category: "anime",
    guide: { en: "{pn} [anime name] — shows anime details\nExample: {pn} demon slayer" }
  },
  onStart: async function ({ api, event, args, message }) {
    const query = args.join(" ").trim();
    const reply = (body) => message ? message.reply(body) : api.sendMessage(body, event.threadID, event.messageID);
    if (!query) return reply("❗ Anime-এর নাম দাও। Example: aniinfo demon slayer");
    let info = null;
    // Kitsu first (free, no key) — same as working anisearch; Jikan often times out / rate-limits
    try {
      const res = await axios.get("https://kitsu.io/api/edge/anime", {
        params: { "filter[text]": query, "page[limit]": 1 }, timeout: 20000,
        headers: { Accept: "application/vnd.api+json", "User-Agent": "JUICE-Bot/1.0" }
      });
      const m = res.data && res.data.data && res.data.data[0];
      if (m && m.attributes) {
        const a = m.attributes;
        info = {
          title: a.canonicalTitle || (a.titles && (a.titles.en || a.titles.en_jp)) || query,
          type: a.subtype || "anime",
          score: a.averageRating ? (a.averageRating / 10).toFixed(1) + "/10" : "N/A",
          status: a.status || "?",
          episodes: a.episodeCount || "?",
          aired: [a.startDate, a.endDate].filter(Boolean).join(" → ") || "?",
          genres: a.ageRating ? "Age: " + a.ageRating : "",
          desc: (a.synopsis || "").slice(0, 400),
          image: a.posterImage && (a.posterImage.large || a.posterImage.medium || a.posterImage.original),
          url: "https://kitsu.io/anime/" + (a.slug || m.id)
        };
      }
    } catch (e) { console.error("aniinfo kitsu:", e.message); }
    if (!info) try {
      const res = await axios.post("https://graphql.anilist.co", {
        query: "query($s:String){Media(search:$s,type:ANIME){title{romaji english}format averageScore episodes status seasonYear genres description(asHtml:false) coverImage{large} siteUrl startDate{year month day} endDate{year month day}}}",
        variables: { s: query }
      }, { timeout: 20000, headers: { "Content-Type": "application/json", "User-Agent": "JUICE-Bot/1.0" } });
      const m = res.data && res.data.data && res.data.data.Media;
      const fmt = d => d && d.year ? `${d.year}-${d.month || "?"}-${d.day || "?"}` : null;
      if (m) info = {
        title: (m.title && (m.title.english || m.title.romaji)) || query,
        type: m.format || "anime",
        score: m.averageScore ? (m.averageScore / 10) + "/10" : "N/A",
        status: m.status || "?", episodes: m.episodes || "?",
        aired: [fmt(m.startDate), fmt(m.endDate)].filter(Boolean).join(" → ") || (m.seasonYear || "?"),
        genres: (m.genres || []).join(", "),
        desc: (m.description || "").replace(/<[^>]+>/g, "").slice(0, 400),
        image: m.coverImage && m.coverImage.large, url: m.siteUrl
      };
    } catch (e) { console.error("aniinfo anilist:", e.message); }
    if (!info) try {
      const res = await axios.get("https://api.jikan.moe/v4/anime", {
        params: { q: query, limit: 1 }, timeout: 20000,
        headers: { "User-Agent": "JUICE-Bot/1.0" }
      });
      const m = res.data && res.data.data && res.data.data[0];
      if (m) info = {
        title: m.title_english || m.title || query,
        type: m.type || "anime",
        score: m.score ? m.score + "/10" : "N/A",
        status: m.status || "?", episodes: m.episodes || "?",
        aired: (m.aired && m.aired.string) || "?",
        genres: (m.genres || []).map(g => g.name).join(", "),
        desc: (m.synopsis || "").slice(0, 400),
        image: m.images && m.images.jpg && m.images.jpg.large_image_url, url: m.url
      };
    } catch (e) { console.error("aniinfo jikan:", e.message); }
    if (!info) return reply(`❌ "${query}" পাওয়া যায়নি। নামটা ঠিক করে আবার চেষ্টা করো।`);
    const msg = `🎬 Title: ${info.title}
📺 Type: ${info.type}
📊 Score: ${info.score}
📡 Status: ${info.status}
🎞 Episodes: ${info.episodes}
📅 Aired: ${info.aired}${info.genres ? `\n🎭 ${info.genres}` : ""}

📝 Description:
${info.desc || "No synopsis found."}${info.desc ? "..." : ""}${info.url ? `\n\n🔗 ${info.url}` : ""}`;
    if (info.image) {
      try {
        const img = await axios.get(info.image, { responseType: "arraybuffer", timeout: 30000, headers: { "User-Agent": "Mozilla/5.0" } });
        if (img.data && img.data.byteLength > 3000) {
          const dir = path.join(__dirname, "cache");
          fs.mkdirSync(dir, { recursive: true });
          const fp = path.join(dir, `aniinfo_${Date.now()}.jpg`);
          fs.writeFileSync(fp, Buffer.from(img.data));
          if (message) return message.reply({ body: msg, attachment: fs.createReadStream(fp) },
            () => { try { fs.unlinkSync(fp); } catch (e) {} });
          return api.sendMessage({ body: msg, attachment: fs.createReadStream(fp) }, event.threadID,
            () => { try { fs.unlinkSync(fp); } catch (e) {} }, event.messageID);
        }
      } catch (e) { console.error("aniinfo image:", e.message); }
    }
    return reply(msg);
  }
};
