
const { createCanvas, loadImage } = require("canvas");
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

// Never let a slow Facebook CDN / API call hang the command forever
// (bot reacted but never replied). Every external await is timed.
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((res) => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

const SILHOUETTE = ["143086968-2856368904622192", "silhouette", "default_profile", "profile_pic_default"];
function isBlankSilhouette(url) { return !url || SILHOUETTE.some((s) => String(url).toLowerCase().includes(s)); }

async function realAvatar(api, usersData, id, threadUser) {
  // 1) thread member info already carries the real thumb
  const tUrl = threadUser?.thumbSrc || threadUser?.thumbSrcBig || threadUser?.profilePictureUrl;
  if (!isBlankSilhouette(tUrl)) return tUrl;
  // 2) api.getUserInfo thumbSrc (same method as fixed slap.js)
  try {
    const info = await withTimeout(api.getUserInfo(id), 6000);
    const u = info?.[id] || info;
    const url = u?.thumbSrc || u?.thumbSrcBig || u?.profilePictureUrl || u?.profilePicture?.uri;
    if (!isBlankSilhouette(url)) return url;
  } catch {}
  // 3) usersData avatar, excluding the blank silhouette
  try {
    const url = await withTimeout(usersData.getAvatarUrl(id), 6000);
    if (!isBlankSilhouette(url)) return url;
  } catch {}
  return null;
}

async function loadAvatar(api, usersData, id, threadUser) {
  const url = await realAvatar(api, usersData, id, threadUser);
  if (!url) return null;
  // Download first with a hard timeout; node-canvas loadImage(url)
  // has no timeout and can hang forever on a slow/blocked CDN.
  try {
    const { data } = await axios.get(url, { responseType: "arraybuffer", timeout: 8000, headers: { "User-Agent": "Mozilla/5.0" } });
    return await withTimeout(loadImage(Buffer.from(data)), 5000);
  } catch { return null; }
}


function fitName(ctx, name, maxWidth, fontSize) {
  let text = String(name || "User");
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  while (text.length > 3 && ctx.measureText(text).width > maxWidth) text = text.slice(0, -2).trim();
  if (text !== String(name || "User")) text += "…";
  return text;
}

// ---- User template (assets/image/pair-template.jpg, 736x920), canvas 1080x1350 ----
// Pfps, names and % together in one box at the top (drawTopBox).
function drawCircleAvatar(ctx, img, name, cx, cy, r) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (img) {
    const sc = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * sc) / 2, cy - (img.height * sc) / 2, img.width * sc, img.height * sc);
  } else {
    const colors = ["#e91e63", "#9c27b0", "#3f51b5", "#009688", "#ff5722", "#795548"];
    let hash = 0; for (const c of String(name || "?")) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    ctx.fillStyle = colors[hash % colors.length];
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(r * 0.95)}px Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(((name || "?").trim().charAt(0) || "?").toUpperCase(), cx, cy + 3);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.strokeStyle = "#ff2e63"; ctx.lineWidth = 5; ctx.stroke();
}

function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + 0.62 * s);
  ctx.bezierCurveTo(cx - 0.98 * s, cy - 0.05 * s, cx - 0.68 * s, cy - 0.80 * s, cx, cy - 0.32 * s);
  ctx.bezierCurveTo(cx + 0.68 * s, cy - 0.80 * s, cx + 0.98 * s, cy - 0.05 * s, cx, cy + 0.62 * s);
  ctx.closePath();
}

function drawPercentage(ctx, percentage, cx, cy) {
  const label = `${Math.round(Number(percentage) || 0)}%`;
  const s = 92;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.40)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  heartPath(ctx, cx, cy, s);
  ctx.fillStyle = "#ff2e63"; ctx.fill();
  ctx.restore();
  heartPath(ctx, cx, cy, s);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = "bold 44px Arial, sans-serif";
  ctx.fillText(label, cx, cy - 14);
}

// Top box: girl on the left (like the template), boy on the right,
// each name beside their own pfp, % in a heart in the centre.
function drawTopBox(ctx, img1, user1, img2, user2, percentage) {
  const bx = 40, by = 36, bw = 1000, bh = 190;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 36); else ctx.rect(bx, by, bw, bh);
  ctx.fillStyle = "rgba(18,18,24,0.78)"; ctx.fill();
  ctx.restore();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 36); else ctx.rect(bx, by, bw, bh);
  ctx.strokeStyle = "rgba(255,46,99,0.9)"; ctx.lineWidth = 4; ctx.stroke();

  // Order by gender when known: girl left, boy right (matches template).
  let left = { img: img1, user: user1 }, right = { img: img2, user: user2 };
  const g1 = String(user1.gender || "").toUpperCase(), g2 = String(user2.gender || "").toUpperCase();
  if (g1 === "MALE" && g2 === "FEMALE") { left = { img: img2, user: user2 }; right = { img: img1, user: user1 }; }

  const r = 62, cy = by + bh / 2;
  drawCircleAvatar(ctx, left.img, left.user.name, 140, cy, r);
  drawCircleAvatar(ctx, right.img, right.user.name, 940, cy, r);

  // Name beside each pfp (not below): girl's name right of her pfp,
  // boy's name left of his pfp.
  ctx.fillStyle = "#ffffff"; ctx.textBaseline = "middle";
  ctx.font = "bold 34px Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(fitName(ctx, left.user.name, 215, 34), 222, cy);
  ctx.textAlign = "right";
  ctx.fillText(fitName(ctx, right.user.name, 215, 34), 858, cy);

  drawPercentage(ctx, percentage, 540, by + bh / 2);
}

async function makePairImage(api, usersData, user1, user2, percentage, outputPath, variant = 1) {
  const [img1, img2] = await Promise.all([
    loadAvatar(api, usersData, user1.id, user1),
    loadAvatar(api, usersData, user2.id, user2)
  ]);
  const W = 1080, H = 1350;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  let template = null;
  template = await withTimeout(loadImage(path.join(__dirname, "assets", "image", "pair-template.jpg")), 5000);
  if (template) ctx.drawImage(template, 0, 0, W, H);
  else { ctx.fillStyle = "#22301f"; ctx.fillRect(0, 0, W, H); }
  drawTopBox(ctx, img1, user1, img2, user2, percentage);
  fs.writeFileSync(outputPath, canvas.toBuffer("image/png"));
}


module.exports = {
        config: {
                name: "pair",
                version: "6.6",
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

                        const threadData = await withTimeout(api.getThreadInfo(event.threadID), 10000, { userInfo: [] }) || { userInfo: [] };
                        const users = threadData.userInfo || [];
                        const myData = users.find((u) => String(u.id) === String(event.senderID)) || { id: event.senderID, name: await withTimeout(usersData.getName(event.senderID), 5000, "User") };
                        const mentionID = Object.keys(event.mentions || {})[0] || (event.messageReply?.senderID || null);

                        let target, percentage;
                        if (mentionID) {
                                const owners = (global.GoatBot?.config?.adminBot || []).map(String);
                                if (owners.includes(String(mentionID)) && !owners.includes(String(event.senderID))) return message.reply("😤 আমার boss-এর সঙ্গে pair হবে না!");
                                target = users.find((u) => String(u.id) === String(mentionID)) || { id: mentionID, name: (event.mentions?.[mentionID] || await withTimeout(usersData.getName(mentionID), 5000, "Partner")).replace(/^@/, "") };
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

                        let imageOk = true;
                        try {
                        await withTimeout(makePairImage(api, usersData,
                                { id: event.senderID, name: myData.name || "User", thumbSrc: myData.thumbSrc, gender: myData.gender },
                                { id: target.id, name: target.name || "Partner", thumbSrc: target.thumbSrc, gender: target.gender },
                                percentage, outputPath, 1), 25000, null);
                        if (!fs.existsSync(outputPath)) imageOk = false;
                        } catch (e) { console.error("Pair image error:", e); imageOk = false; }
                        if (!imageOk) {
                                api.setMessageReaction("✅", event.messageID, () => {}, true);
                                return message.reply(getLang("success", myData.name || "User", target.name || "Partner", percentage));
                        }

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
