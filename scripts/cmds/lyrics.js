const axios = require("axios");

module.exports = {
        config: {
                name: "lyrics",
                version: "3.0",
                author: "Excited OVI",
                countDown: 10,
                role: 0,
                description: {
                        en: "Search and get the real lyrics of any song",
                        vi: "Tìm kiếm và lấy lời bài hát thực tế của bất kỳ bài hát nào"
                },
                category: "music",
                guide: {
                        en: '   {pn} [song name]: Search lyrics by song name' +
                                '\n   {pn} Oporadhi Arman Alif',
                        vi: '   {pn} [tên bài hát]: Tìm lời bài hát theo tên' +
                                '\n   {pn} Oporadhi Arman Alif'
                }
        },

        langs: {
                en: {
                        noQuery: "🎵 গানের নাম দাও। যেমন: -lyrics Oporadhi Arman Alif",
                        notFound: "😔 \"%1\" গানের lyrics পাওয়া যায়নি। গায়কের নামসহ আবার চেষ্টা করো।",
                        success: "🎵 | 𝐇𝐞𝐫𝐞'𝐬 𝐲𝐨𝐮𝐫 𝐬𝐨𝐧𝐠 𝐥𝐲𝐫𝐢𝐜𝐬 𝐛𝐚𝐛𝐲:\n\n• Artist name: %1\n• Song name: %2\n\n%3",
                        error: "😔 দুঃখিত, এখন lyrics আনা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"
                },
                vi: {
                        noQuery: "🎵 গানের নাম দাও। যেমন: -lyrics Oporadhi Arman Alif",
                        notFound: "😔 \"%1\" গানের lyrics পাওয়া যায়নি। গায়কের নামসহ আবার চেষ্টা করো।",
                        success: "🎵 | 𝐇𝐞𝐫𝐞'𝐬 𝐲𝐨𝐮𝐫 𝐬𝐨𝐧𝐠 𝐥𝐲𝐫𝐢𝐜𝐬 𝐛𝐚𝐛𝐲:\n\n• Artist name: %1\n• Song name: %2\n\n%3",
                        error: "😔 দুঃখিত, এখন lyrics আনা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"
                }
        },

        onStart: async function ({ api, args, event, getLang }) {
                const searchQuery = args.join(" ").trim();
                if (!searchQuery) return api.sendMessage(getLang("noQuery"), event.threadID, event.messageID);

                api.setMessageReaction("⏳", event.messageID, () => {}, true);

                try {
                        // LRCLIB: free, no API key needed
                        const { data } = await axios.get("https://lrclib.net/api/search", {
                                params: { q: searchQuery },
                                timeout: 20000,
                                headers: { "User-Agent": "JUICE-Bot (Messenger bot)" }
                        });

                        const hit = Array.isArray(data) ? data.find(d => d.plainLyrics) : null;
                        if (!hit) {
                                api.setMessageReaction("❌", event.messageID, () => {}, true);
                                return api.sendMessage(getLang("notFound", searchQuery), event.threadID, event.messageID);
                        }

                        let text = hit.plainLyrics.trim();
                        if (text.length > 3500) text = text.slice(0, 3500) + "\n\n... (বাকিটা কেটে দেওয়া হয়েছে)";

                        api.setMessageReaction("✅", event.messageID, () => {}, true);
                        return api.sendMessage(
                                getLang("success", hit.artistName || "Unknown", hit.trackName || searchQuery, text),
                                event.threadID,
                                event.messageID
                        );
                } catch (err) {
                        console.error("lyrics error:", err.message);
                        api.setMessageReaction("❌", event.messageID, () => {}, true);
                        return api.sendMessage(getLang("error"), event.threadID, event.messageID);
                }
        }
};
