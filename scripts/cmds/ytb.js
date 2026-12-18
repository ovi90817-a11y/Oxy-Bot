const axios = require("axios");
module.exports.config = {
  name: "ytb", aliases: ["youtube", "yt"], version: "1.0", author: "Excited OVI",
  countDown: 5, role: 0,
  shortDescription: "YouTube video search",
  longDescription: "Search YouTube videos and get links",
  category: "media",
  guide: { en: "{pn} <search>\nExample: {pn} shape of you" }
};
module.exports.onStart = async function ({ api, event, args }) {
  const query = args.join(" ").trim();
  if (!query) return api.sendMessage("❌ কী খুঁজবে লেখো। Example: ytb shape of you", event.threadID, event.messageID);
  try {
    const res = await axios.get("https://www.youtube.com/results", {
      params: { search_query: query }, timeout: 30000,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept-Language": "en-US" }
    });
    const html = String(res.data);
    const seen = new Set();
    const results = [];
    const re = /"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"\}\]/g;
    let m;
    while ((m = re.exec(html)) && results.length < 5) {
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      let title = m[2];
      try { title = JSON.parse(`"${m[2]}"`); } catch (e) {}
      results.push({ id: m[1], title });
    }
    if (!results.length) {
      // fallback: just video IDs
      const idRe = /"videoId":"([A-Za-z0-9_-]{11})"/g;
      while ((m = idRe.exec(html)) && results.length < 5) {
        if (seen.has(m[1])) continue;
        seen.add(m[1]);
        results.push({ id: m[1], title: "YouTube Video" });
      }
    }
    if (!results.length) return api.sendMessage(`❌ "${query}" এর কোনো video পাওয়া যায়নি।`, event.threadID, event.messageID);
    let out = `🎬 YouTube: ${query}\n\n`;
    results.forEach((r, i) => { out += `${i + 1}. ${r.title}\nhttps://youtu.be/${r.id}\n\n`; });
    return api.sendMessage(out.trim(), event.threadID, event.messageID);
  } catch (err) {
    console.error("ytb error:", err.message);
    return api.sendMessage(`❌ Search করা যায়নি। সরাসরি দেখো:\nhttps://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, event.threadID, event.messageID);
  }
};
