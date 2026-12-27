const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const VIDEOS = [
    "https://files.catbox.moe/eqxd0q.mp4",
    "https://files.catbox.moe/0iib9o.mp4",
    "https://files.catbox.moe/a67poh.mp4",
    "https://files.catbox.moe/htt8wj.mp4",
    "https://files.catbox.moe/up16lu.mp4",
    "https://files.catbox.moe/0q1dn1.mp4",
    "https://files.catbox.moe/bei56p.mp4",
    "https://files.catbox.moe/w93ovb.mp4",
    "https://files.catbox.moe/n156pc.mp4"
];

const CAPTIONS = [
    "✨ Welcome to 𝗝υɪ𝘊𝘌's world — where every moment comes with a little magic. 🎀",
    "🎀 𝗝υɪ𝘊𝘌 is here! Your cute little Messenger companion is always ready. ✨",
    "💫 A little 𝗝υɪ𝘊𝘌 moment to brighten your day. Keep smiling! ❤️",
    "🌸 Meet 𝗝υɪ𝘊𝘌 — cute, friendly and always active. 🤖🎀",
    "⚡ 𝗝υɪ𝘊𝘌 is online! Let's make every moment a little more fun. ✨",
    "💖 Sending some 𝗝υɪ𝘊𝘌 vibes your way. Stay happy and keep smiling! 🎀",
    "🌙 Just a small moment with 𝗝υɪ𝘊𝘌 — enjoy the vibe. ✨",
    "🤖 Your friendly 𝗝υɪ𝘊𝘌 is here with another little surprise. 🎀❤️",
    "✨ 𝗝υɪ𝘊𝘌 has arrived! Sit back, relax and enjoy the moment. 💕"
];

module.exports = {
    config: {
        name: "juice",
        aliases: ["sizu", "juiceinfo", "sizuinfo", "sz"],
        version: "3.0",
        author: "Excited OVI",
        countDown: 5,
        role: 0,
        shortDescription: {
            en: "𝗝υɪ𝘊𝘌 bot information with video"
        },
        longDescription: {
            en: "Shows 𝗝υɪ𝘊𝘌 information with a random video and caption"
        },
        category: "info",
        guide: {
            en: "{pn}"
        }
    },

    langs: {
        en: {
            info: `╭━━━〔 🎀𝗝υɪ𝘊𝘌 〕━━━╮
┃
┃ ✦ Name : —͞𝗝 υ ɪ 𝘊𝘌♡︎🎀 🎀
┃ ✦ Age : 18
┃ ✦ Study : Inter 1st Year
┃ ✦ Gender : Female
┃ ✦ Relationship : Single 💔
┃ ✦ Status : Active ⚡
┃ ✦ Type : Messenger Bot 🤖
┃ ✦ Developer : Excited OVI
┃ ✦ App : এটা আমার app, download দাও — ওখানে কথা হবে 👇
┃ https://github.com/oxybbz/rivo-server/releases/latest
┃
╰━━━━━━━━━━━━━━━━━━╯`,

            error: "❌ 𝗝υɪ𝘊𝘌 video could not be sent."
        }
    },

    onStart: async function ({ api, event, message, getLang }) {

        let filePath = null;

        try {

            // Random video
            const videoURL =
                VIDEOS[Math.floor(Math.random() * VIDEOS.length)];

            // Random English caption
            const caption =
                CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)];

            const cacheDir = path.join(__dirname, "cache");

            await fs.ensureDir(cacheDir);

            filePath = path.join(
                cacheDir,
                `𝗝υɪ𝘊𝘌_${Date.now()}.mp4`
            );

            // Download video
            const response = await axios({
                method: "GET",
                url: videoURL,
                responseType: "stream",
                timeout: 60000
            });

            const writer = fs.createWriteStream(filePath);

            response.data.pipe(writer);

            await new Promise((resolve, reject) => {
                writer.on("finish", resolve);
                writer.on("error", reject);
            });

            // Send video
            await message.reply({
                body: `${caption}\n\n${getLang("info")}`,
                attachment: fs.createReadStream(filePath)
            });

        } catch (error) {

            console.error("𝗝υɪ𝘊𝘌 ERROR:", error);

            try {
                await message.reply(getLang("error"));
            } catch (e) {}

        } finally {

            // Delete downloaded video
            if (filePath) {
                setTimeout(async () => {
                    try {
                        if (await fs.pathExists(filePath)) {
                            await fs.remove(filePath);
                        }
                    } catch (e) {}
                }, 10000);
            }
        }
    }
};
