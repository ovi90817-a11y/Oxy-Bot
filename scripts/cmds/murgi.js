const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
        config: {
                name: "murgi",
                version: "3.0",
                author: "Excited OVI",
                countDown: 10,
                role: 0,
                description: {
                        en: "Give someone a murgi effect",
                        vi: "Tạo hiệu ứng murgi cho ai đó"
                },
                category: "fun",
                guide: {
                        en: '   {pn} <@tag>: Give murgi effect by tagging'
                                + '\n   {pn} <uid>: Create effect using UID'
                                + '\n   (Or use by replying to a message)',
                        vi: '   {pn} <@tag>: Tạo hiệu ứng murgi bằng cách gắn thẻ'
                                + '\n   {pn} <uid>: Tạo hiệu ứng bằng UID'
                                + '\n   (Hoặc phản hồi tin nhắn)'
                }
        },

        langs: {
                en: {
                        noTarget: "🐔 কাউকে mention করো, reply দাও, অথবা UID দাও।",
                        success: "Baby, it’s just for fun. Don’t take it seriously.\n• 𝐄𝐟𝐟𝐞𝐜𝐭: 𝐌𝐮𝐫𝐠𝐢 🐔\n• 𝐓𝐚𝐫𝐠𝐞𝐭: %1",
                        error: "😔 দুঃখিত, এখন murgi effect বানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"
                },
                vi: {
                        noTarget: "🐔 কাউকে mention করো, reply দাও, অথবা UID দাও।",
                        success: "Baby, it’s just for fun. Don’t take it seriously.\n• 𝐄𝐟𝐟𝐞𝐜𝐭: 𝐌𝐮𝐫𝐠𝐢 🐔\n• 𝐓𝐚𝐫𝐠𝐞𝐭: %1",
                        error: "😔 দুঃখিত, এখন murgi effect বানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"
                }
        },

        onStart: async function ({ api, event, args, message, getLang }) {
                const { senderID, mentions, messageReply, messageID } = event;
                let id2;
                if (messageReply) id2 = messageReply.senderID;
                else if (mentions && Object.keys(mentions).length > 0) id2 = Object.keys(mentions)[0];
                else if (args[0] && !isNaN(args[0])) id2 = args[0];
                else id2 = senderID;

                if (!id2) return message.reply(getLang("noTarget"));

                let targetName = "User";
                try {
                        const userInfo = await api.getUserInfo(id2);
                        if (userInfo && userInfo[id2]) targetName = userInfo[id2].name || userInfo[id2].firstName || "User";
                } catch (e) {}

                api.setMessageReaction("⏳", messageID, () => {}, true);

                const cacheDir = path.join(__dirname, "cache");
                const filePath = path.join(cacheDir, `murgi_${id2}.png`);

                try {
                        if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

                        // Build the effect locally with canvas (old MahMUD API is dead)
                        const { createCanvas, loadImage } = require("canvas");
                        const W = 800, H = 800;
                        const canvas = createCanvas(W, H);
                        const ctx = canvas.getContext("2d");

                        const grad = ctx.createLinearGradient(0, 0, 0, H);
                        grad.addColorStop(0, "#fff7d6");
                        grad.addColorStop(1, "#ffd93b");
                        ctx.fillStyle = grad;
                        ctx.fillRect(0, 0, W, H);

                        // wings
                        ctx.fillStyle = "#ffffff";
                        for (const dir of [-1, 1]) {
                                ctx.save();
                                ctx.translate(W / 2 + dir * 250, 470);
                                ctx.rotate(dir * -0.5);
                                ctx.beginPath();
                                ctx.ellipse(0, 0, 150, 70, 0, 0, Math.PI * 2);
                                ctx.fill();
                                ctx.restore();
                        }

                        // profile picture in a circle
                        const cx = W / 2, cy = 360, r = 210;
                        let drewPic = false;
                        try {
                                const pic = await axios.get(`https://graph.facebook.com/${id2}/picture?width=720&height=720`, {
                                        responseType: "arraybuffer", timeout: 20000
                                });
                                const img = await loadImage(Buffer.from(pic.data));
                                ctx.save();
                                ctx.beginPath();
                                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                                ctx.closePath();
                                ctx.clip();
                                ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
                                ctx.restore();
                                drewPic = true;
                        } catch (e) {}
                        if (!drewPic) {
                                ctx.fillStyle = "#ffffff";
                                ctx.beginPath();
                                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                                ctx.fill();
                                ctx.fillStyle = "#e67e22";
                                ctx.font = "bold 200px sans-serif";
                                ctx.textAlign = "center";
                                ctx.fillText((targetName || "U").charAt(0).toUpperCase(), cx, cy + 70);
                        }
                        ctx.strokeStyle = "#ffffff";
                        ctx.lineWidth = 12;
                        ctx.beginPath();
                        ctx.arc(cx, cy, r, 0, Math.PI * 2);
                        ctx.stroke();

                        // chicken comb
                        ctx.fillStyle = "#e63946";
                        for (const [dx, dy, rr] of [[-70, -215, 45], [0, -245, 55], [70, -215, 45]]) {
                                ctx.beginPath();
                                ctx.arc(cx + dx, cy + dy, rr, 0, Math.PI * 2);
                                ctx.fill();
                        }
                        // beak
                        ctx.fillStyle = "#f39c12";
                        ctx.beginPath();
                        ctx.moveTo(cx - 45, cy + 60);
                        ctx.lineTo(cx + 45, cy + 60);
                        ctx.lineTo(cx, cy + 130);
                        ctx.closePath();
                        ctx.fill();
                        // wattle
                        ctx.fillStyle = "#e63946";
                        ctx.beginPath();
                        ctx.ellipse(cx, cy + 165, 28, 45, 0, 0, Math.PI * 2);
                        ctx.fill();

                        ctx.fillStyle = "#7a4a00";
                        ctx.textAlign = "center";
                        ctx.font = "bold 72px sans-serif";
                        ctx.fillText("MURGI", cx, 710);
                        ctx.font = "bold 40px sans-serif";
                        const name = targetName.length > 28 ? targetName.slice(0, 28) + "…" : targetName;
                        ctx.fillText(name, cx, 765);

                        fs.writeFileSync(filePath, canvas.toBuffer("image/png"));
                        api.setMessageReaction("🪽", messageID, () => {}, true);

                        return message.reply({
                                body: getLang("success", targetName),
                                attachment: fs.createReadStream(filePath)
                        }, () => { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); });
                } catch (err) {
                        console.error("murgi error:", err.message);
                        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                        api.setMessageReaction("❌", messageID, () => {}, true);
                        return message.reply(getLang("error"));
                }
        }
};
