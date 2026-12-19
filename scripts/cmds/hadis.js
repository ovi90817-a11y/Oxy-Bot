const axios = require("axios");

const mahmud = async () => {
        const base = await axios.get("https://raw.githubusercontent.com/aura-mahmud/HINATA/main/baseApiUrl.json", { timeout: 10000 });
        return base.data.mahmud;
};


const LOCAL_HADIS = [
 { text: "রাসূলুল্লাহ (সা.) বলেছেন: তোমাদের মধ্যে সর্বোত্তম সেই ব্যক্তি, যে কুরআন শেখে এবং শেখায়।", source: "সহীহ বুখারী: ৫০২৭" },
 { text: "রাসূলুল্লাহ (সা.) বলেছেন: পবিত্রতা ঈমানের অর্ধেক।", source: "সহীহ মুসলিম: ২২৩" },
 { text: "রাসূলুল্লাহ (সা.) বলেছেন: যে ব্যক্তি আল্লাহ ও শেষ দিনের প্রতি ঈমান রাখে, সে যেন ভালো কথা বলে অথবা চুপ থাকে।", source: "সহীহ বুখারী: ৬০১৮" },
 { text: "রাসূলুল্লাহ (সা.) বলেছেন: সত্য মানুষকে পুণ্যের দিকে নিয়ে যায়, আর পুণ্য জান্নাতের দিকে নিয়ে যায়।", source: "সহীহ বুখারী: ৬০৯৪" },
 { text: "রাসূলুল্লাহ (সা.) বলেছেন: তোমাদের কেউ প্রকৃত মুমিন হতে পারবে না, যতক্ষণ না সে তার ভাইয়ের জন্য তাই পছন্দ করে যা নিজের জন্য পছন্দ করে।", source: "সহীহ বুখারী: ১৩" }
];

module.exports = {
        config: {
                name: "hadis",
                aliases: ["hadith", "হাদিস"],
                version: "1.7",
                author: "Excited OVI",
                countDown: 5,
                role: 0,
                description: {
                        bn: "র‍্যান্ডম বাংলা হাদিস এবং এর উৎস জানুন",
                        en: "Get a random Bangla Hadis with its source",
                        vi: "Lấy một câu Hadis ngẫu nhiên bằng tiếng Bangla"
                },
                category: "Islamic",
                guide: {
                        bn: '   {pn}: একটি র‍্যান্ডম হাদিস পেতে ব্যবহার করুন',
                        en: '   {pn}: Use to get a random Hadis',
                        vi: '   {pn}: Sử dụng để lấy một câu Hadis ngẫu nhiên'
                }
        },

        langs: {
                bn: {
                        wait: "⌛ বেবি, একটি হাদিস সংগ্রহ করছি... একটু অপেক্ষা করো! <🖤",
                        error: "× হাদিস সংগ্রহ করতে সমস্যা হয়েছে: %1। প্রয়োজনে Contact Excited OVI।"
                },
                en: {
                        wait: "⌛ Baby, fetching a Hadis for you... Please wait! <🖤",
                        error: "× API error: %1. Contact Excited OVI for help."
                },
                vi: {
                        noInput: "⌛ Cưng ơi, đang lấy một câu Hadis... Chờ chút nhé! <🖤",
                        error: "× Lỗi: %1. Liên hệ Excited OVI để hỗ trợ."
                }
        },

        onStart: async function ({ api, event, message, getLang }) {
                const authorName = String.fromCharCode(69, 120, 99, 105, 116, 101, 100, 32, 79, 86, 73);
                if (this.config.author !== authorName) {
                        return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
                }

                try {
                        api.setMessageReaction("⌛", event.messageID, () => {}, true);
                        
                        const baseUrl = await mahmud();
                        const res = await axios.get(`${baseUrl}/api/hadis`, { timeout: 10000 });
                        
                        if (!res.data || !res.data.text) throw new Error("Hadis content not found.");

                        const { text, source } = res.data;
                        const msg = `${text}\n`
                                  + `• ${source || "Unknown"} 🖤`;

                        api.setMessageReaction("✅", event.messageID, () => {}, true);
                        return message.reply(msg);

                } catch (err) {
                        const h = LOCAL_HADIS[Math.floor(Math.random() * LOCAL_HADIS.length)];
                        api.setMessageReaction("✅", event.messageID, () => {}, true);
                        return message.reply(`${h.text}\n• ${h.source} 🖤`);
                }
        }
};
