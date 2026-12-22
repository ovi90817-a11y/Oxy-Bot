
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

async function makePairImage(api, usersData, user1, user2, percentage, outputPath) {
  const [img1, img2] = await Promise.all([
    loadAvatar(api, usersData, user1.id, user1),
    loadAvatar(api, usersData, user2.id, user2)
  ]);
  const canvas = createCanvas(1000, 650);
  const ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 1000, 650);
  g.addColorStop(0, "#0f2027"); g.addColorStop(0.55, "#203a43"); g.addColorStop(1, "#e91e63");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, 650);
  // soft circles
  ctx.globalAlpha = 0.14; ctx.fillStyle = "#ffffff";
  for (const [x, y, r] of [[120, 90, 90], [900, 80, 70], [850, 580, 110], [90, 590, 80], [500, 60, 45]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 52px Arial, sans-serif";
  ctx.fillText("Successful Pairing", 500, 72);
  drawAvatarOrInitial(ctx, img1, user1.name, 265, 300, 280, "#ffd54f");
  drawAvatarOrInitial(ctx, img2, user2.name, 735, 300, 280, "#ffd54f");
  drawHeart(ctx, 500, 285, 130, "#ff4081");
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 34px Arial, sans-serif";
  ctx.fillText(percentage + "%", 500, 292);
  ctx.font = "bold 40px Arial, sans-serif";
  ctx.fillText(fitName(ctx, user1.name, 400, 40), 265, 495);
  ctx.fillText(fitName(ctx, user2.name, 400, 40), 735, 495);
  ctx.font = "bold 36px Arial, sans-serif";
  ctx.fillText("Love Percentage: " + percentage + "%", 500, 580);
  fs.writeFileSync(outputPath, canvas.toBuffer("image/png"));
}

module.exports = {
        config: {
                name: "pair2",
                version: "5.8",
                author: "Excited OVI",
                countDown: 10,
                role: 0,
                description: {
                        bn: "গ্রুপের মেম্বারদের মধ্যে আপনার পারফেক্ট ম্যাচ খুঁজুন",
                        en: "Find your perfect match among group members",
                        vi: "Tìm mảnh ghép hoàn hảo của bạn trong số các thành viên nhóm"
                },
                category: "love",
                guide: {
                        bn: '   {pn}: আপনার ম্যাচ খুঁজে পেতে ব্যবহার করুন',
                        en: '   {pn}: Use to find your match',
                        vi: '   {pn}: Sử dụng để tìm cặp đôi của bạn'
                }
        },

        langs: {
                bn: {
                        noGender: "× বেবি, আপনার জেন্ডার প্রোফাইলে সেট করা নেই",
                        noMatch: "× দুঃখিত, এই গ্রুপে আপনার জন্য কোনো ম্যাচ পাওয়া যায়নি",
                        success: "💞 𝐒𝐮𝐜𝐜𝐞𝐬𝐬𝐟𝐮𝐥 𝐏𝐚𝐢𝐫𝐢𝐧𝐠\n• %1\n• %2\n\n𝐋𝐨𝐯𝐞 𝐏𝐞𝐫𝐜𝐞𝐧𝐭𝐚𝐠𝐞: %3%",
                        error: "× সমস্যা হয়েছে: %1। প্রয়োজনে Contact Excited OVI।"
                },
                en: {
                        noGender: "× Baby, your gender is not defined in your profile",
                        noMatch: "× Sorry, no match found for you in this group",
                        success: "💞 𝐒𝐮𝐜𝐜𝐞𝐬𝐬𝐟𝐮𝐥 𝐏𝐚𝐢𝐫𝐢𝐧𝐠\n• %1\n• %2\n\n𝐋𝐨𝐯𝐞 𝐏𝐞𝐫𝐜𝐞𝐧𝐭𝐚𝐠𝐞: %3%",
                        error: "× API error: %1. Contact Excited OVI for help."
                },
                vi: {
                        noGender: "× Cưng ơi, giới tính của cưng không được xác định",
                        noMatch: "× Rất tiếc, không tìm thấy mảnh ghép nào cho cưng",
                        success: "💞 𝐆𝐡𝐞́𝐩 đ𝐨̂𝐢 𝐭𝐡𝐚̀𝐧𝐠 𝐜𝐨̂𝐧𝐠\n• %1\n• %2\n\n𝐓𝐲̉ 𝐥𝐞̣̂ 𝐭𝐢̀𝐧𝐡 𝐜𝐚̉𝐦: %3%",
                        error: "× Lỗi: %1. Liên hệ Excited OVI để hỗ trợ."
                }
        },

        onStart: async function ({ api, event, message, getLang, usersData }) {
                const authorName = String.fromCharCode(69, 120, 99, 105, 116, 101, 100, 32, 79, 86, 73);
                if (this.config.author !== authorName) {
                        return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
                }

                const outputPath = path.join(__dirname, "cache", `pair_${event.senderID}_${Date.now()}.png`);
                fs.ensureDirSync(path.dirname(outputPath));

                try {
                        api.setMessageReaction("😘", event.messageID, () => {}, true);

                        const threadData = await api.getThreadInfo(event.threadID);
                        const users = threadData.userInfo || [];
                        const myData = users.find((u) => String(u.id) === String(event.senderID)) || { id: event.senderID, name: await usersData.getName(event.senderID).catch(() => "User") };
                        const mentionID = Object.keys(event.mentions || {})[0] || (event.type === "message_reply" ? event.messageReply?.senderID : null);

                        let target, percentage;
                        if (mentionID) {
                                const owners = (global.GoatBot?.config?.adminBot || []).map(String);
                                if (owners.includes(String(mentionID)) && !owners.includes(String(event.senderID))) return message.reply("😤 আমার boss-এর সঙ্গে pair হবে না!");
                                target = users.find((u) => String(u.id) === String(mentionID)) || { id: mentionID, name: (event.mentions?.[mentionID] || await usersData.getName(mentionID).catch(() => "Partner")).replace(/^@/, "") };
                                percentage = 50 + ([String(event.senderID), String(mentionID)].sort().join(":").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 51);
                        } else {
                                if (!myData.gender) return message.reply(getLang("noGender"));
                                const myGender = myData.gender.toUpperCase();
                                let matchCandidates;
                                if (myGender === "MALE") matchCandidates = users.filter((u) => u.gender === "FEMALE" && String(u.id) !== String(event.senderID));
                                else if (myGender === "FEMALE") matchCandidates = users.filter((u) => u.gender === "MALE" && String(u.id) !== String(event.senderID));
                                else matchCandidates = users.filter((u) => String(u.id) !== String(event.senderID));
                                if (matchCandidates.length === 0) {
                                        api.setMessageReaction("🥺", event.messageID, () => {}, true);
                                        return message.reply(getLang("noMatch"));
                                }
                                target = matchCandidates[Math.floor(Math.random() * matchCandidates.length)];
                                percentage = Math.floor(Math.random() * 100) + 1;
                        }

                        await makePairImage(api, usersData,
                                { id: event.senderID, name: myData.name || "User", thumbSrc: myData.thumbSrc },
                                { id: target.id, name: target.name || "Partner", thumbSrc: target.thumbSrc },
                                percentage, outputPath);

                        return message.reply({
                                body: getLang("success", myData.name || "User", target.name || "Partner", percentage),
                                attachment: fs.createReadStream(outputPath)
                        }, () => {
                                api.setMessageReaction("✅", event.messageID, () => {}, true);
                                if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
                        });
                } catch (err) {
                        console.error("Pair Error:", err);
                        api.setMessageReaction("❌", event.messageID, () => {}, true);
                        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
                        return message.reply(getLang("error", err.message));
                }
        }
};
