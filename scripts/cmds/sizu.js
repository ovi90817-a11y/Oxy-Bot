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
    "✨ Welcome to Sizu's world — where every moment comes with a little magic. 🎀",
    "🎀 Sizu is here! Your cute little Messenger companion is always ready. ✨",
    "💫 A little Sizu moment to brighten your day. Keep smiling! ❤️",
    "🌸 Meet Sizu — cute, friendly and always active. 🤖🎀",
    "⚡ Sizu is online! Let's make every moment a little more fun. ✨",
    "💖 Sending some Sizu vibes your way. Stay happy and keep smiling! 🎀",
    "🌙 Just a small moment with Sizu — enjoy the vibe. ✨",
    "🤖 Your friendly Sizu is here with another little surprise. 🎀❤️",
    "✨ Sizu has arrived! Sit back, relax and enjoy the moment. 💕"
];

module.exports = {
    config: {
        name: "sizu",
        aliases: ["sizuinfo", "sz"],
        version: "3.0",
        author: "Ahmed Sumon",
        countDown: 5,
        role: 0,
        shortDescription: {
            en: "Sizu bot information with video"
        },
        longDescription: {
            en: "Shows Sizu information with a random video and caption"
        },
        category: "info",
        guide: {
            en: "{pn}"
        }
    },

    langs: {
        en: {
            info: `╭━━━〔 🎀 SIZU 〕━━━╮
┃
┃ ✦ Name : Sizuka Minamoto 🎀
┃ ✦ Age : 18
┃ ✦ Study : Inter 1st Year
┃ ✦ Gender : Female
┃ ✦ Relationship : Single 💔
┃ ✦ Status : Active ⚡
┃ ✦ Type : Messenger Bot 🤖
┃ ✦ Developer : Ahmed Sumon
┃
╰━━━━━━━━━━━━━━━━━━╯`,

            error: "❌ Sizu video could not be sent."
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
                `sizu_${Date.now()}.mp4`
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

            console.error("SIZU ERROR:", error);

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
