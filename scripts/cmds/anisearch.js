const axios = require("axios");
const fs = require("fs");
const path = require("path");
module.exports = {
  config: {
    name: "anisearch", aliases: ["anime"], version: "2.0", author: "Excited OVI",
    countDown: 5, role: 0,
    shortDescription: { en: "Search anime info" },
    longDescription: { en: "Search anime by name (AniList/Jikan)" },
    category: "media",
    guide: { en: "{pn} [anime name]\nExample: {pn} naruto" }
  },
  onStart: async function ({ api, event, args, message }) {
    const query = args.join(" ").trim();
    if (!query) return message.reply("❌ Anime-এর নাম দাও। Example: anisearch naruto");
    let info = null;
    // Kitsu first (free, no key)
    try {
      const res = await axios.get("https://kitsu.io/api/edge/anime", {
        params: { "filter[text]": query, "page[limit]": 1 }, timeout: 20000,
        headers: { Accept: "application/vnd.api+json" }
      });
      const m = res.data && res.data.data && res.data.data[0];
      if (m && m.attributes) {
        const a = m.attributes;
        info = {
          title: a.canonicalTitle || (a.titles && (a.titles.en || a.titles.en_jp)) || query,
          score: a.averageRating ? (a.averageRating / 10).toFixed(1) + "/10" : "N/A",
          episodes: a.episodeCount || "?", status: a.status || "",
          year: (a.startDate || "").slice(0, 4), genres: "",
          desc: (a.synopsis || "").slice(0, 500),
          image: a.posterImage && (a.posterImage.large || a.posterImage.medium),
          url: "https://kitsu.io/anime/" + (a.slug || m.id)
        };
      }
    } catch (e) { console.error("anisearch kitsu:", e.message); }
    if (!info) try {
      const res = await axios.post("https://graphql.anilist.co", {
        query: "query($s:String){Media(search:$s,type:ANIME){title{romaji english}averageScore episodes status seasonYear genres description(asHtml:false) coverImage{large} siteUrl}}",
        variables: { s: query }
      }, { timeout: 20000, headers: { "Content-Type": "application/json" } });
      const m = res.data && res.data.data && res.data.data.Media;
      if (m) info = {
        title: (m.title && (m.title.english || m.title.romaji)) || query,
        score: m.averageScore ? (m.averageScore / 10) + "/10" : "N/A",
        episodes: m.episodes || "?", status: m.status || "", year: m.seasonYear || "",
        genres: (m.genres || []).join(", "),
        desc: (m.description || "").replace(/<[^>]+>/g, "").slice(0, 500),
        image: m.coverImage && m.coverImage.large, url: m.siteUrl
      };
    } catch (e) { console.error("anisearch anilist:", e.message); }
    // Jikan fallback
    if (!info) {
      try {
        const res = await axios.get("https://api.jikan.moe/v4/anime", {
          params: { q: query, limit: 1 }, timeout: 20000,
          headers: { "User-Agent": "JUICE-Bot/1.0" }
        });
        const m = res.data && res.data.data && res.data.data[0];
        if (m) info = {
          title: m.title_english || m.title || query,
          score: m.score ? m.score + "/10" : "N/A",
          episodes: m.episodes || "?", status: m.status || "", year: m.year || "",
          genres: (m.genres || []).map(g => g.name).join(", "),
          desc: (m.synopsis || "").slice(0, 500),
          image: m.images && m.images.jpg && m.images.jpg.large_image_url, url: m.url
        };
      } catch (e) { console.error("anisearch jikan:", e.message); }
    }
    if (!info) return message.reply(`❌ "${query}" পাওয়া যায়নি। নামটা ঠিক করে আবার চেষ্টা করো।`);
    const body = `🎌 ${info.title}\n⭐ Score: ${info.score}\n📺 Episodes: ${info.episodes} | ${info.status} ${info.year}\n🏷️ ${info.genres}\n\n${info.desc}${info.url ? `\n\n🔗 ${info.url}` : ""}`;
    if (info.image) {
      try {
        const img = await axios.get(info.image, { responseType: "arraybuffer", timeout: 30000 });
        const dir = path.join(__dirname, "cache");
        fs.mkdirSync(dir, { recursive: true });
        const fp = path.join(dir, `anime_${Date.now()}.jpg`);
        fs.writeFileSync(fp, Buffer.from(img.data));
        return message.reply({ body, attachment: fs.createReadStream(fp) },
          () => { try { fs.unlinkSync(fp); } catch (e) {} });
      } catch (e) { /* fall through to text */ }
    }
    return message.reply(body);
  }
};
