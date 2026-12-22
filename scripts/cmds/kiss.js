
const { createCanvas, loadImage } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const SILHOUETTE = ["143086968-2856368904622192", "silhouette", "default_profile", "profile_pic_default"];
function isBlankSilhouette(url) { return !url || SILHOUETTE.some((s) => String(url).toLowerCase().includes(s)); }

async function realAvatar(api, usersData, id, threadUser) {
  // 1) thread member info already carries the real thumb
  const tUrl = threadUser?.thumbSrc || threadUser?.thumbSrcBig || threadUser?.profilePictureUrl;
  if (!isBlankSilhouette(tUrl)) return tUrl;
  // 2) api.getUserInfo thumbSrc (same method as fixed slap.js)
  try {
    const info = await api.getUserInfo(id);
    const u = info?.[id] || info;
    const url = u?.thumbSrc || u?.thumbSrcBig || u?.profilePictureUrl || u?.profilePicture?.uri;
    if (!isBlankSilhouette(url)) return url;
  } catch {}
  // 3) usersData avatar, excluding the blank silhouette
  try {
    const url = await usersData.getAvatarUrl(id);
    if (!isBlankSilhouette(url)) return url;
  } catch {}
  return null;
}

async function loadAvatar(api, usersData, id, threadUser) {
  const url = await realAvatar(api, usersData, id, threadUser);
  if (!url) return null;
  try { return await loadImage(url); } catch {}
  try {
    const { data } = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
    return await loadImage(Buffer.from(data));
  } catch { return null; }
}

function drawAvatarOrInitial(ctx, img, name, cx, cy, size, ring) {
  const x = cx - size / 2, y = cy - size / 2;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, size / 2 + 6, 0, Math.PI * 2);
  ctx.fillStyle = ring; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
  if (img) {
    const s = Math.max(size / img.width, size / img.height);
    ctx.drawImage(img, x + (size - img.width * s) / 2, y + (size - img.height * s) / 2, img.width * s, img.height * s);
  } else {
    // never a blank silhouette: coloured circle with the first letter
    const colors = ["#e91e63", "#9c27b0", "#3f51b5", "#009688", "#ff5722", "#795548"];
    let h = 0; for (const c of String(name || "?")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    ctx.fillStyle = colors[h % colors.length]; ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(size * 0.45)}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(((name || "?").trim().charAt(0) || "?").toUpperCase(), cx, cy + 2);
  }
  ctx.restore();
}

function drawHeart(ctx, cx, cy, size, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(size / 100, size / 100);
  ctx.beginPath();
  ctx.moveTo(0, 35);
  ctx.bezierCurveTo(-55, -5, -35, -50, 0, -22);
  ctx.bezierCurveTo(35, -50, 55, -5, 0, 35);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

function fitName(ctx, name, maxWidth, fontSize) {
  let text = String(name || "User");
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  while (text.length > 3 && ctx.measureText(text).width > maxWidth) text = text.slice(0, -2).trim();
  if (text !== String(name || "User")) text += "…";
  return text;
}


async function makeKissImage(api, usersData, user1, user2, outputPath, variant) {
  const [img1, img2] = await Promise.all([
    loadAvatar(api, usersData, user1.id, user1),
    loadAvatar(api, usersData, user2.id, user2)
  ]);
  const canvas = createCanvas(1000, 650);
  const ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 1000, 650);
  if (variant === 2) { g.addColorStop(0, "#141e30"); g.addColorStop(0.6, "#6a3093"); g.addColorStop(1, "#ff5e8a"); }
  else { g.addColorStop(0, "#ff758c"); g.addColorStop(0.55, "#ff7eb3"); g.addColorStop(1, "#a18cd1"); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, 650);
  ctx.globalAlpha = 0.16; ctx.fillStyle = "#ffffff";
  for (const [x, y, r] of [[110, 90, 85], [910, 90, 65], [860, 580, 105], [80, 590, 75]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  drawAvatarOrInitial(ctx, img1, user1.name, 275, 300, 300, "#ffffff");
  drawAvatarOrInitial(ctx, img2, user2.name, 725, 300, 300, "#ffffff");
  drawHeart(ctx, 500, 270, 150, "#ff1744");
  ctx.font = "72px Arial, sans-serif";
  ctx.fillText("💋", 500, 400);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 40px Arial, sans-serif";
  ctx.fillText(fitName(ctx, user1.name, 410, 40), 275, 520);
  ctx.fillText(fitName(ctx, user2.name, 410, 40), 725, 520);
  fs.writeFileSync(outputPath, canvas.toBuffer("image/png"));
}

async function resolveUser(api, usersData, event, id, fallbackName) {
  let threadUser = null;
  try {
    const threadData = await api.getThreadInfo(event.threadID);
    threadUser = (threadData.userInfo || []).find((u) => String(u.id) === String(id)) || null;
  } catch {}
  const name = threadUser?.name || fallbackName || await usersData.getName(id).catch(() => null) || "User";
  return { id, name: String(name).replace(/^@/, ""), thumbSrc: threadUser?.thumbSrc };
}

module.exports = {
        config: {
                name: "kiss",
                aliases: ["চুমা", "কিস"],
                version: "5.8",
                author: "Excited OVI",
                countDown: 5,
                role: 0,
                description: {
                        bn: "কাউকে মেনশন দিয়ে একটি রোমান্টিক কিস ইমেজ তৈরি করুন",
                        en: "Generate a romantic kiss image by mentioning someone",
                        vi: "Tạo hình ảnh hôn lãng mạn bằng cách gắn thẻ ai đó"
                },
                category: "love",
                guide: {
                        bn: '   {pn} <@tag>: কাউকে কিস করতে ট্যাগ করুন',
                        en: '   {pn} <@tag>: Tag someone to kiss',
                        vi: '   {pn} <@tag>: Gắn thẻ ai đó để hôn'
                }
        },

        langs: {
                bn: {
                        noTarget: "× বেবি, কিস করার জন্য কাউকে তো মেনশন দাও! 💋",
                        wait: "তোমার কিস ইমেজটি তৈরি করছি... একটু অপেক্ষা করো বেবি! <😘",
                        success: "এই নাও তোমাদের কিস ইমেজ বেবি! 🙈",
                        error: "× সমস্যা হয়েছে: %1। প্রয়োজনে Contact Excited OVI।"
                },
                en: {
                        noTarget: "× Baby, please mention someone to kiss! 💋",
                        wait: "Generating your kiss image... Please wait a moment baby! <😘",
                        success: "Here’s your kiss image baby! 🙈",
                        error: "× API error: %1. Contact Excited OVI for help."
                },
                vi: {
                        noTarget: "× Cưng ơi, hãy gắn thẻ ai đó để hôn đi! 💋",
                        wait: "Đang tạo hình ảnh hôn cho cưng... Chờ chút nhé! <😘",
                        success: "Ảnh hôn của cưng đây! 🙈",
                        error: "× Lỗi: %1. Liên hệ Excited OVI để hỗ trợ."
                }
        },

        onStart: async function ({ api, event, message, getLang, usersData }) {
                const authorName = String.fromCharCode(69, 120, 99, 105, 116, 101, 100, 32, 79, 86, 73);
                if (this.config.author !== authorName) {
                        return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
                }

                const mentions = Object.keys(event.mentions || {});
                const replyID = event.type === "message_reply" ? event.messageReply?.senderID : null;
                if (mentions.length === 0 && !replyID) return message.reply(getLang("noTarget"));

                const senderID = event.senderID;
                const targetID = mentions[0] || replyID;
                const owners = (global.GoatBot?.config?.adminBot || []).map(String);
                if (owners.includes(String(targetID)) && !owners.includes(String(senderID))) return message.reply("😤 আমার boss-কে kiss দেওয়া যাবে না!");
                const cacheDir = path.join(__dirname, "cache");
                fs.ensureDirSync(cacheDir);
                const imgPath = path.join(cacheDir, `kiss_${senderID}_${targetID}_${Date.now()}.png`);

                try {
                        api.setMessageReaction("😘", event.messageID, () => {}, true);
                        const [user1, user2] = await Promise.all([
                                resolveUser(api, usersData, event, senderID),
                                resolveUser(api, usersData, event, targetID, event.mentions?.[targetID])
                        ]);
                        await makeKissImage(api, usersData, user1, user2, imgPath, 1);
                        return message.reply({
                                body: getLang("success"),
                                attachment: fs.createReadStream(imgPath)
                        }, () => {
                                api.setMessageReaction("✅", event.messageID, () => {}, true);
                                if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
                        });
                } catch (err) {
                        console.error("Kiss Error:", err);
                        api.setMessageReaction("❌", event.messageID, () => {}, true);
                        if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
                        return message.reply(getLang("error", err.message));
                }
        }
};
