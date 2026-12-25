const { drive } = global.utils;
const { nickNameBot } = global.GoatBot.config;
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

const CACHE_DIR = path.join(__dirname, "cache");

// Nickname format: ⎯͢⎯  𝐍𝐚𝐦𝐞🎀  (name in math-bold font)
function toMathBold(text) {
  return String(text).replace(/[A-Za-z0-9]/g, ch => {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D400 + code - 65);
    if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D41A + code - 97);
    return String.fromCodePoint(0x1D7CE + code - 48);
  });
}
function formatNickname(name) {
  const clean = String(name || "").trim().replace(/^@+/, "").replace(/\s+/g, " ");
  const styled = toMathBold(clean);
  return `⎯͢⎯  ${styled}🎀`;
}

module.exports = {
  config: {
    name: "welcome",
    version: "13.5",
    author: "Excited OVI",
    category: "events"
  },

  langs: {
    en: {
      defaultWelcomeMessage:
        "𝗪ᴇʟᴄᴏᴍᴇ {userName} 🎉\n" +
        "━━━━━━━━━━━━━━━━━━━━\n" +
        "🌸 Wᴇʟᴄᴏᴍᴇ ᴛᴏ {threadName}!\n" +
        "👥 Yᴏᴜ ᴀʀᴇ ᴏᴜʀ {memberCount} ᴍᴇᴍʙᴇʀ.\n" +
        "💗 Aᴅᴅᴇᴅ ʙʏ: {inviterName}\n\n" +
        "✨ Gʟᴀᴅ ᴛᴏ ʜᴀᴠᴇ ʏᴏᴜ ʜᴇʀᴇ!\n" +
        "Eɴᴊᴏʏ ʏᴏᴜʀ sᴛᴀʏ ᴀɴᴅ ᴍᴀᴋᴇ ɢʀᴇᴀᴛ ᴍᴇᴍᴏʀɪᴇs!",

      botAddedMessage:
        "━━━━━━━━━━━━━━━━━━━━\n\n" +
        "🤖 𝗕ᴏᴛ Sᴜᴄᴄᴇssғᴜʟʟʏ Aᴅᴅᴇᴅ!\n\n" +
        "━━━━━━━━━━━━━━━━━━━━\n\n" +
        "👋 Hᴇʟʟᴏ ᴇᴠᴇʀʏᴏɴᴇ!\n" +
        "Tʜᴀɴᴋ ʏᴏᴜ ғᴏʀ ᴀᴅᴅɪɴɢ ᴍᴇ ᴛᴏ ʏᴏᴜʀ ɢʀᴏᴜᴘ.\n\n" +
        "📌 𝗚ʀᴏᴜᴘ Iɴғᴏʀᴍᴀᴛɪᴏɴ\n" +
        "🏷️ Gʀᴏᴜᴘ: {threadName}\n" +
        "🤖 Bᴏᴛ: {botName}\n" +
        "⚙️ Pʀᴇғɪx: {prefix}\n\n" +
        "📖 𝗖ᴏᴍᴍᴀɴᴅ Gᴜɪᴅᴇ\n" +
        "» {prefix}help\n" +
        "» Cʜᴇᴄᴋ ᴀʟʟ ᴀᴠᴀɪʟᴀʙʟᴇ ᴄᴏᴍᴍᴀɴᴅs.\n\n" +
        "━━━━━━━━━━━━━━━━━━━━"
    }
  },

  onStart: async ({
    threadsData,
    message,
    event,
    api,
    usersData,
    globalData,
    getLang
  }) => {
    // Welcome jay bot off thakleo, just welcome.
    if (event.logMessageType !== "log:subscribe") return;

    const { threadID } = event;
    const threadData = await withTimeout(threadsData.get(threadID), 8000, null)
      || { threadName: null, settings: {}, data: {} };
    threadData.settings = threadData.settings || {};
    threadData.data = threadData.data || {};
    const addedMembers = event.logMessageData?.addedParticipants || [];

    const threadName = threadData.threadName || "Our Group";
    const prefix = global.utils.getPrefix(threadID);
    const inviterID = event.author;
    const botID = String(api.getCurrentUserID());
    let welcomedAny = false;

    // This group's own -nickformat if set, otherwise the default format.
    let groupNickFormat = null;
    let applyNickFormat = null;
    try {
      const nickformat = require("../cmds/nickformat.js");
      applyNickFormat = nickformat.applyNickFormat;
      groupNickFormat = await nickformat.getGroupNickFormat(globalData, botID, threadID);
    } catch (err) {
      console.error("[WELCOME] Nickformat error:", err);
    }

    for (const user of addedMembers) {
      const userID = String(user.userFbId);

      // BOT ADDED
      if (userID === botID) {
        if (nickNameBot) {
          await withTimeout(
            Promise.resolve(api.changeNickname(nickNameBot, threadID, botID)).then(() => true),
            15000, false);
        }

        const botName = nickNameBot || "Excited OVI Bot";

        const botMessage = getLang("botAddedMessage")
          .replace(/\{threadName\}/g, threadName)
          .replace(/\{botName\}/g, botName)
          .replace(/\{prefix\}/g, prefix);

        try {
          await message.send(botMessage);
        } catch (err) {
          console.error("[WELCOME] Bot welcome error:", err);
        }

        continue;
      }

      // NORMAL MEMBER: set nickname in the group's format if it has
      // one (-nickformat), otherwise the owner's default format.
      const userName = user.fullName || "New Member";
      // Never rename the owner / extra owner when they (re)join.
      const _isOwnerJoin = userID === "61596098282639"
        || (process.env.BOT_EXTRA_OWNER && userID === String(process.env.BOT_EXTRA_OWNER));
      if (!_isOwnerJoin) {
        await withTimeout(Promise.resolve(api.changeNickname(
          groupNickFormat && applyNickFormat
            ? applyNickFormat(groupNickFormat, userName)
            : formatNickname(userName),
          threadID, userID)).then(() => true), 15000, false);
      }

      if (!threadData.settings?.sendWelcomeMessage) continue;
      let inviterName = "Group Admin";

      try {
        if (inviterID) {
          inviterName = await usersData.getName(inviterID);
        }
      } catch (err) {
        console.error("[WELCOME] Inviter error:", err);
      }

      const memberCount = event.participantIDs?.length || 0;

      let { welcomeMessage } = threadData.data || {};

      if (!welcomeMessage) {
        welcomeMessage = getLang("defaultWelcomeMessage");
      }

      welcomeMessage = welcomeMessage
        .replace(/\{userName\}/g, userName)
        .replace(/\{userTag\}/g, userName)
        .replace(/\{threadName\}/g, threadName)
        .replace(/\{memberCount\}/g, memberCount)
        .replace(/\{inviterName\}/g, inviterName);

      let welcomeImagePath = null;

      try {
        welcomeImagePath = await createWelcomeCard({
          userName,
          threadName,
          memberCount,
          inviterName,
          newUserID: userID,
          inviterID,
          threadID,
          api
        });
      } catch (err) {
        console.error("[WELCOME] Card error:", err);
      }

      const form = {
        body: welcomeMessage,
        mentions: [{
          tag: userName,
          id: userID
        }]
      };

      if (welcomeImagePath && await fs.pathExists(welcomeImagePath)) {
        form.attachment = fs.createReadStream(welcomeImagePath);
      } else if (threadData.data?.welcomeAttachment) {
        try {
          const attachments = await Promise.allSettled(
            threadData.data.welcomeAttachment.map(file =>
              drive.getFile(file, "stream")
            )
          );

          const valid = attachments
            .filter(item => item.status === "fulfilled")
            .map(item => item.value);

          if (valid.length) form.attachment = valid;
        } catch (err) {
          console.error("[WELCOME] Attachment error:", err);
        }
      }

      try {
        await message.send(form);
        welcomedAny = true;
      } catch (err) {
        console.error("[WELCOME] Send error:", err);
      } finally {
        if (welcomeImagePath) {
          await fs.remove(welcomeImagePath).catch(() => {});
        }
      }
    }

    // Mention everyone once so the whole group welcomes the new member(s).
    // Owner can turn this off/on with -mention off / -mention on.
    let everyoneMentionOn = true;
    try {
      if (globalData) {
        const saved = await withTimeout(globalData.get("welcomeEveryoneMention", "data", true), 5000, true);
        if (typeof saved === "boolean") everyoneMentionOn = saved;
      }
    } catch (_) {}
    if (welcomedAny && everyoneMentionOn) {
      try {
        let participantIDs = event.participantIDs || [];
        if (!participantIDs.length && api.getThreadInfo) {
          const info = await withTimeout(api.getThreadInfo(threadID), 15000, null);
          participantIDs = info?.participantIDs || [];
        }
        const ids = participantIDs.filter(id => String(id) !== botID);
        let body = "@everyone sobai notun member ke welcome koro, group e active thako sobai!";
        const mentions = [];
        let i = 0;
        for (const uid of ids) {
          if (body.length <= i) body += "!";
          let fromIndex = 0;
          if (body.slice(0, i).lastIndexOf(body[i]) !== -1) fromIndex = i;
          mentions.push({ tag: body[i], id: uid, fromIndex });
          i++;
        }
        const payload = mentions.length ? { body, mentions } : body;
        if (api.sendMessage)
          await withTimeout(Promise.resolve(api.sendMessage(payload, threadID)).then(() => true), 20000, false);
        else await message.send(payload);
      } catch (err) {
        console.error("[WELCOME] Everyone mention error:", err);
      }
    }
  }
};

// =====================================
// HIGH QUALITY IMAGE DOWNLOAD
// =====================================

async function downloadImage(url) {
  if (!url) return null;

  try {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 15000,
      maxContentLength: 15 * 1024 * 1024,
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    const buffer = Buffer.from(response.data);

    if (!buffer.length) return null;

    return buffer;
  } catch (err) {
    console.error("[WELCOME] Image download:", err.message);
    return null;
  }
}

async function getProfileImage(userID, api) {
  try {
    // Try Facebook profile endpoint first.
    const token = process.env.FACEBOOK_ACCESS_TOKEN;

    if (token) {
      const url =
        `https://graph.facebook.com/${userID}/picture` +
        `?type=large&width=1024&height=1024&redirect=true` +
        `&access_token=${encodeURIComponent(token)}`;

      const buffer = await downloadImage(url);

      if (buffer) {
        try {
          return await loadImage(buffer);
        } catch {}
      }
    }

    // Fallback to Messenger profile thumbnail.
    const info = await api.getUserInfo([userID]);
    const imageURL = info?.[userID]?.thumbSrc;

    if (imageURL) {
      const buffer = await downloadImage(imageURL);

      if (buffer) {
        return await loadImage(buffer);
      }
    }
  } catch (err) {
    console.error("[WELCOME] Profile error:", err.message);
  }

  return null;
}

async function getGroupImage(threadID, api) {
  try {
    const info = await api.getThreadInfo(threadID);

    if (info?.imageSrc) {
      const buffer = await downloadImage(info.imageSrc);

      if (buffer) return await loadImage(buffer);
    }
  } catch (err) {
    console.error("[WELCOME] Group image error:", err.message);
  }

  return null;
}

// =====================================
// TEXT FUNCTIONS
// =====================================

function unicodeToPlain(str) {
  if (!str) return "";

  const ranges = [
    [0x1D400, 0x1D419, "A"],
    [0x1D41A, 0x1D433, "a"],
    [0x1D434, 0x1D44D, "A"],
    [0x1D44E, 0x1D467, "a"],
    [0x1D468, 0x1D481, "A"],
    [0x1D482, 0x1D49B, "a"],
    [0x1D5D4, 0x1D5ED, "A"],
    [0x1D5EE, 0x1D607, "a"],
    [0x1D63C, 0x1D655, "A"],
    [0x1D656, 0x1D66F, "a"],
    [0x1D7CE, 0x1D7D7, "0"],
    [0xFF21, 0xFF3A, "A"],
    [0xFF41, 0xFF5A, "a"],
    [0xFF10, 0xFF19, "0"],
    [0x24B6, 0x24CF, "A"],
    [0x24D0, 0x24E9, "a"]
  ];

  const singles = {
    0x1D49C: "A",
    0x212C: "B",
    0x2102: "C",
    0x2145: "D",
    0x2130: "E",
    0x2131: "F",
    0x210A: "g",
    0x210B: "H",
    0x2110: "I",
    0x2111: "I",
    0x2112: "L",
    0x2113: "l",
    0x2115: "N",
    0x2118: "P",
    0x211A: "Q",
    0x211B: "R",
    0x211C: "R",
    0x2124: "Z",
    0x2128: "Z",
    0x2070: "0",
    0x00B9: "1",
    0x00B2: "2",
    0x00B3: "3",
    0x2074: "4",
    0x2075: "5",
    0x2076: "6",
    0x2077: "7",
    0x2078: "8",
    0x2079: "9"
  };

  let result = "";

  for (const char of str) {
    const cp = char.codePointAt(0);

    if (singles[cp] !== undefined) {
      result += singles[cp];
      continue;
    }

    let mapped = false;

    for (const [start, end, base] of ranges) {
      if (cp >= start && cp <= end) {
        result += String.fromCodePoint(
          base.codePointAt(0) + cp - start
        );
        mapped = true;
        break;
      }
    }

    if (!mapped) result += char;
  }

  return result;
}

function readableText(str) {
  return unicodeToPlain(String(str || ""));
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// =====================================
// CANVAS HELPERS
// =====================================

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCircleAvatar(ctx, img, cx, cy, r) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const size = Math.min(img.width, img.height);
  const sx = (img.width - size) / 2;
  const sy = (img.height - size) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    img,
    sx, sy, size, size,
    cx - r, cy - r, r * 2, r * 2
  );

  ctx.restore();
}

function drawWrappedText(ctx, text, x, centerY, maxWidth, options = {}) {
  const {
    maxSize = 30,
    minSize = 16,
    maxLines = 2,
    color = "#ffffff"
  } = options;

  let size = maxSize;
  let lines = [];

  while (size >= minSize) {
    ctx.font = `bold ${size}px "Segoe UI", Arial`;
    lines = [];
    let currentLine = "";

    for (const word of String(text || "Our Group").split(/\s+/)) {
      const test = currentLine ? currentLine + " " + word : word;

      if (ctx.measureText(test).width <= maxWidth) {
        currentLine = test;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }

    if (currentLine) lines.push(currentLine);
    if (lines.length <= maxLines) break;
    size--;
  }

  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];

    while (
      ctx.measureText(last + "…").width > maxWidth &&
      last.length > 1
    ) {
      last = last.slice(0, -1);
    }

    lines[maxLines - 1] = last + "…";
  }

  ctx.save();
  ctx.font = `bold ${size}px "Segoe UI", Arial`;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const lineHeight = size + 10;
  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + i * lineHeight);
  });

  ctx.restore();
}

function fitText(ctx, text, maxWidth, maxSize = 34, minSize = 14) {
  let size = maxSize;
  let result = String(text || "");

  while (size > minSize) {
    ctx.font = `bold ${size}px "Segoe UI", Arial`;
    if (ctx.measureText(result).width <= maxWidth) break;
    size--;
  }

  ctx.font = `bold ${size}px "Segoe UI", Arial`;

  while (
    ctx.measureText(result).width > maxWidth &&
    result.length > 1
  ) {
    result = result.slice(0, -1);
  }

  if (result !== text) result += "…";

  return { text: result, size };
}

// =====================================
// MAIN WELCOME CARD
// =====================================

async function createWelcomeCard({
  userName,
  threadName,
  memberCount,
  inviterName,
  newUserID,
  inviterID,
  threadID,
  api
}) {
  await fs.ensureDir(CACHE_DIR);

  const W = 1200;
  const H = 630;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Template cards: user-supplied WELCOME designs (assets/welcome-template*.jpg/png)
  // rotate randomly with the built-in pink card, so every design comes up.
  // Add more same-style template images to assets/ and they join the rotation.
  try {
    const assetsDir = path.join(__dirname, "assets");
    let templateFiles = [];
    if (await fs.pathExists(assetsDir)) {
      templateFiles = (await fs.readdir(assetsDir))
        .filter(name => /^welcome-template.*\.(jpg|jpeg|png)$/i.test(name))
        .sort();
    }
    // Round-robin: every welcome uses the next design, so all pictures
    // come one after another instead of repeating the same one.
    const designs = [...templateFiles, "__pink__"];
    global.__welcomeDesignIndex = (global.__welcomeDesignIndex || 0) % designs.length;
    const pickedDesign = designs[global.__welcomeDesignIndex];
    global.__welcomeDesignIndex++;
    if (pickedDesign !== "__pink__") {
      const picked = pickedDesign;
      const templatePath = path.join(assetsDir, picked);
      const template = await loadImage(templatePath);
      if (picked === "welcome-template.jpg") {
        ctx.drawImage(template, 0, 0, W, H);
      } else {
        // Cover-fill so other template sizes are not stretched.
        const scale = Math.max(W / template.width, H / template.height);
        const dw = template.width * scale;
        const dh = template.height * scale;
        ctx.drawImage(template, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }

      // Corners: group (top-left), bot owner (top-right),
      // new member (bottom-left), admin who added them (bottom-right).
      const OWNER_ID = "61596098282639";
      const [groupImgTop, ownerImgTop, memberImg, adminImg] = await Promise.all([
        getGroupImage(threadID, api),
        getProfileImage(OWNER_ID, api),
        getProfileImage(newUserID, api),
        inviterID ? getProfileImage(inviterID, api) : Promise.resolve(null)
      ]);
      const drawTopPill = (x, img, smallLabel, label, alignRight, pillY = 16, pillW = 440) => {
        const pillH = 64;
        ctx.fillStyle = "rgba(255,255,255,0.90)";
        roundRect(ctx, x, pillY, pillW, pillH, 32);
        ctx.fill();
        ctx.strokeStyle = "rgba(21,147,201,0.55)";
        ctx.lineWidth = 2;
        roundRect(ctx, x, pillY, pillW, pillH, 32);
        ctx.stroke();

        const avatarCX = alignRight ? x + pillW - 38 : x + 38;
        const avatarCY = pillY + pillH / 2;
        if (img) {
          drawCircleAvatar(ctx, img, avatarCX, avatarCY, 26);
        } else {
          ctx.fillStyle = "#1593c9";
          ctx.beginPath();
          ctx.arc(avatarCX, avatarCY, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = 'bold 24px "Segoe UI", Arial';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label.charAt(0).toUpperCase(), avatarCX, avatarCY + 1);
        }
        ctx.strokeStyle = "#1593c9";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(avatarCX, avatarCY, 26, 0, Math.PI * 2);
        ctx.stroke();

        const textX = alignRight ? x + pillW - 76 : x + 76;
        ctx.textAlign = alignRight ? "right" : "left";
        ctx.textBaseline = "middle";
        ctx.font = 'bold 11px "Segoe UI", Arial';
        ctx.fillStyle = "#5aa9cf";
        ctx.fillText(smallLabel, textX, pillY + 19);
        const fittedName = fitText(ctx, label, pillW - 100, 25, 14);
        ctx.font = `bold ${fittedName.size}px "Segoe UI", Arial`;
        ctx.fillStyle = "#0b6fa8";
        ctx.fillText(fittedName.text, textX, pillY + 43);
      };
      drawTopPill(16, groupImgTop, "GROUP", readableText(threadName || "Our Group"), false);
      drawTopPill(W - 456, ownerImgTop, "BOT OWNER", "Excited OVI", true);
      drawTopPill(16, memberImg, "NEW MEMBER", readableText(userName || "New Member"), false, H - 80, 320);
      drawTopPill(W - 336, adminImg, "ADMIN", readableText(inviterName || "Admin"), true, H - 80, 320);

      const groupLabel = readableText(threadName || "Our Group").toUpperCase();
      if (picked === "welcome-template.jpg") {
        // First template: cover its store text, group name in the same strip.
        const bandX = W * 0.355;
        const bandY = H * 0.765;
        const bandW = W * 0.60;
        const bandH = H * 0.065;
        ctx.fillStyle = "#79d2f2";
        ctx.fillRect(bandX - 6, H * 0.735, bandW + 12, H * 0.09);
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, bandX, bandY, bandW, bandH, 6);
        ctx.fill();
        const fitted = fitText(ctx, `WELCOME TO ${groupLabel}`, bandW - 24, 30, 13);
        ctx.font = `bold ${fitted.size}px "Segoe UI", Arial`;
        ctx.fillStyle = "#1593c9";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fitted.text, bandX + bandW / 2, bandY + bandH / 2 + 1);
      } else {
        // Other templates: group name in a pill at the bottom centre.
        const bandW = 520;
        const bandH = 56;
        const bandX = (W - bandW) / 2;
        const bandY = H - bandH - 22;
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        roundRect(ctx, bandX, bandY, bandW, bandH, 28);
        ctx.fill();
        ctx.strokeStyle = "rgba(21,147,201,0.55)";
        ctx.lineWidth = 2;
        roundRect(ctx, bandX, bandY, bandW, bandH, 28);
        ctx.stroke();
        const fitted = fitText(ctx, `WELCOME TO ${groupLabel}`, bandW - 40, 30, 13);
        ctx.font = `bold ${fitted.size}px "Segoe UI", Arial`;
        ctx.fillStyle = "#0b6fa8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fitted.text, W / 2, bandY + bandH / 2 + 1);
      }

      const tempPath = path.join(
        CACHE_DIR,
        `welcome_${Date.now()}_${newUserID}.png`
      );
      await fs.writeFile(tempPath, canvas.toBuffer("image/png"));
      return tempPath;
    }
  } catch (err) {
    console.error("[WELCOME] Template card error:", err);
  }

  const [newUserImg, inviterImg, groupImg] = await Promise.all([
    getProfileImage(newUserID, api),
    inviterID ? getProfileImage(inviterID, api) : Promise.resolve(null),
    getGroupImage(threadID, api)
  ]);

  const safeUser = readableText(userName);
  const safeInviter = readableText(inviterName);
  const safeGroup = readableText(threadName);

  // BACKGROUND
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#180716");
  bg.addColorStop(0.35, "#5C1036");
  bg.addColorStop(0.65, "#9E245B");
  bg.addColorStop(1, "#190715");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(850, 180, 10, 850, 180, 480);
  glow.addColorStop(0, "rgba(255,100,180,0.30)");
  glow.addColorStop(1, "rgba(0,0,0,0)");

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Decorative particles
  for (let i = 0; i < 180; i++) {
    const x = (Math.sin(i * 2.3) * 0.5 + 0.5) * W;
    const y = (Math.sin(i * 4.7) * 0.5 + 0.5) * H;

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.arc(x, y, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const splitX = 460;
  const PAD = 42;
  const leftCX = splitX / 2;

  ctx.fillStyle = "rgba(15,4,17,0.48)";
  ctx.fillRect(0, 0, splitX, H);

  // Outer border
  ctx.strokeStyle = "rgba(255,160,205,0.55)";
  ctx.lineWidth = 2;
  roundRect(ctx, 7, 7, W - 14, H - 14, 20);
  ctx.stroke();

  // LEFT SIDE
  ctx.textAlign = "center";
  ctx.font = 'bold 19px "Segoe UI", Arial';
  ctx.fillStyle = "#FFB1D1";
  ctx.fillText("N E W   M E M B E R", leftCX, 65);

  const avatarR = 115;
  const avatarY = 265;

  ctx.save();
  ctx.shadowColor = "#FF5FA5";
  ctx.shadowBlur = 25;
  ctx.strokeStyle = "#FF79B5";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(leftCX, avatarY, avatarR + 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (newUserImg) {
    drawCircleAvatar(ctx, newUserImg, leftCX, avatarY, avatarR);
  } else {
    ctx.fillStyle = "#42152D";
    ctx.beginPath();
    ctx.arc(leftCX, avatarY, avatarR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "65px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("👤", leftCX, avatarY);
  }

  const userText = fitText(ctx, safeUser, splitX - 45, 34, 15);

  ctx.textAlign = "center";
  ctx.font = `bold ${userText.size}px "Segoe UI", Arial`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(userText.text, leftCX, avatarY + avatarR + 45);

  // MEMBER BADGE
  const badgeText = `✦ ${ordinal(memberCount)} Member ✦`;
  ctx.font = 'bold 18px "Segoe UI", Arial';

  const badgeW = ctx.measureText(badgeText).width + 38;
  const badgeX = leftCX - badgeW / 2;
  const badgeY = 445;

  const badgeGradient = ctx.createLinearGradient(
    badgeX, 0, badgeX + badgeW, 0
  );

  badgeGradient.addColorStop(0, "#A81750");
  badgeGradient.addColorStop(0.5, "#F04E92");
  badgeGradient.addColorStop(1, "#A81750");

  ctx.fillStyle = badgeGradient;
  roundRect(ctx, badgeX, badgeY, badgeW, 40, 12);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, badgeX, badgeY, badgeW, 40, 12);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, leftCX, badgeY + 20);

  // RIGHT SIDE
  const rX = splitX + PAD;
  const rRight = W - PAD;
  const rW = rRight - rX;

  const headingGradient = ctx.createLinearGradient(rX, 0, rX + 500, 0);
  headingGradient.addColorStop(0, "#FFFFFF");
  headingGradient.addColorStop(1, "#FF9CC6");

  ctx.textAlign = "left";
  ctx.font = 'bold 40px "Segoe UI", Arial';
  ctx.fillStyle = headingGradient;
  ctx.fillText("Welcome To Our Group", rX, 90);

  ctx.strokeStyle = "#FF78AE";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(rX, 106);
  ctx.lineTo(rX + 145, 106);
  ctx.stroke();

  // GROUP
  const groupSecY = 155;
  const gAvSize = 90;

  ctx.font = 'bold 13px "Segoe UI", Arial';
  ctx.fillStyle = "#FFB1D1";
  ctx.fillText("G R O U P", rX, groupSecY);

  const gAx = rX;
  const gAy = groupSecY + 15;

  if (groupImg) {
    ctx.save();
    roundRect(ctx, gAx, gAy, gAvSize, gAvSize, 17);
    ctx.clip();

    ctx.drawImage(groupImg, gAx, gAy, gAvSize, gAvSize);
    ctx.restore();

    ctx.strokeStyle = "#FF80B5";
    ctx.lineWidth = 3;
    roundRect(ctx, gAx, gAy, gAvSize, gAvSize, 17);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#50132F";
    roundRect(ctx, gAx, gAy, gAvSize, gAvSize, 17);
    ctx.fill();

    ctx.font = "44px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("🏠", gAx + 45, gAy + 45);
  }

  drawWrappedText(
    ctx,
    safeGroup,
    gAx + gAvSize + 23,
    gAy + gAvSize / 2,
    rRight - (gAx + gAvSize + 23),
    { maxSize: 31, minSize: 16, maxLines: 2 }
  );

  // DIVIDER
  const dividerY = gAy + gAvSize + 24;

  const dividerGradient = ctx.createLinearGradient(rX, 0, rRight, 0);
  dividerGradient.addColorStop(0, "rgba(255,140,190,0.6)");
  dividerGradient.addColorStop(1, "rgba(255,140,190,0)");

  ctx.strokeStyle = dividerGradient;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rX, dividerY);
  ctx.lineTo(rRight, dividerY);
  ctx.stroke();

  // ADDED BY
  const invSecY = dividerY + 28;
  const invAvR = 52;

  ctx.font = 'bold 13px "Segoe UI", Arial';
  ctx.fillStyle = "#FFB3CF";
  ctx.textAlign = "left";
  ctx.fillText("A D D E D   B Y", rX, invSecY);

  const invCX = rX + invAvR;
  const invCY = invSecY + 15 + invAvR;

  if (inviterImg) {
    ctx.save();
    ctx.shadowColor = "#FF64A0";
    ctx.shadowBlur = 15;
    ctx.strokeStyle = "#FF8DBB";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(invCX, invCY, invAvR + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawCircleAvatar(ctx, inviterImg, invCX, invCY, invAvR);
  } else {
    ctx.fillStyle = "#50132F";
    ctx.beginPath();
    ctx.arc(invCX, invCY, invAvR, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWrappedText(
    ctx,
    safeInviter,
    invCX + invAvR + 20,
    invCY,
    rRight - (invCX + invAvR + 20),
    { maxSize: 30, minSize: 16, maxLines: 2 }
  );

  // FOOTER
  const footerY = 530;
  const footerH = 60;

  const footerGradient = ctx.createLinearGradient(
    rX, footerY, rRight, footerY + footerH
  );

  footerGradient.addColorStop(0, "rgba(255,90,160,0.18)");
  footerGradient.addColorStop(1, "rgba(255,20,90,0.08)");

  ctx.fillStyle = footerGradient;
  roundRect(ctx, rX, footerY, rW, footerH, 15);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,150,195,0.35)";
  ctx.lineWidth = 1;
  roundRect(ctx, rX, footerY, rW, footerH, 15);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = 'bold 24px "Segoe UI", Arial';
  ctx.fillStyle = "#FFB1D0";
  ctx.fillText("Powered By Excited OVI", rX + rW / 2, footerY + 37);

  ctx.textAlign = "right";
  ctx.font = '400 14px "Segoe UI", Arial';
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText("Enjoy Your Stay ✨", W - 28, H - 20);

  // SAVE HIGH QUALITY PNG
  const tempPath = path.join(
    CACHE_DIR,
    `welcome_${Date.now()}_${newUserID}.png`
  );

  await fs.writeFile(tempPath, canvas.toBuffer("image/png"));

  return tempPath;
  }

// Used by scripts/cmds/welcomecard.js (mention + "welcome" trigger).
module.exports.createWelcomeCard = createWelcomeCard;
module.exports.formatNickname = formatNickname;
