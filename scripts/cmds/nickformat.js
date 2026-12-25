// Per-group nickname format: -nickformat 𝐎𝐝𝐯𝐞𝐫𝐬 [name]🌌
// [name] is replaced by each member's real name in math-bold
// (Latin/digits; Bengali names stay as they are). The format is saved
// per threadID in globalData under nickFormats_<botID>, so each group
// keeps its own format across restarts/deploys and other groups are
// untouched. Setting/changing/resetting re-applies nicknames to every
// member right away, exactly like -fixnick (skips bot + owner).
// -nickformat alone shows the group's current format.
// -nickformat reset (or off) removes it and re-applies the default.
// Permission is the same as -fixnick: owner, or an oxyaccs member in
// their own group. Mentioning someone never changes nicknames.
const OWNER_ID = "61596098282639";
const BOT_ID = "61597787847467";
const DEFAULT_FORMAT = "⎯͢⎯  [name]🎀";
const MAX_FORMAT_LENGTH = 100;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

// Same math-bold styling as scripts/events/welcome.js formatNickname.
function toMathBold(text) {
  return String(text).replace(/[A-Za-z0-9]/g, ch => {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D400 + code - 65);
    if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D41A + code - 97);
    return String.fromCodePoint(0x1D7CE + code - 48);
  });
}

function applyNickFormat(format, name) {
  const clean = String(name || "").trim().replace(/^@+/, "").replace(/\s+/g, " ");
  const styled = toMathBold(clean);
  const tpl = format && /\[name\]/i.test(format) ? String(format) : DEFAULT_FORMAT;
  return tpl.replace(/\[name\]/gi, () => styled);
}

async function loadNickFormats(globalData, botID) {
  let formats = null;
  if (globalData?.get)
    formats = await withTimeout(globalData.get("nickFormats_" + botID, "data", {}), 5000, null);
  if (!formats || typeof formats !== "object" || Array.isArray(formats))
    formats = global.__nickFormats || {};
  global.__nickFormats = formats;
  return formats;
}

async function saveNickFormats(globalData, botID, formats) {
  global.__nickFormats = formats;
  if (!globalData?.set) return false;
  try {
    await withTimeout(globalData.get("nickFormats_" + botID, "data", {}), 5000, null);
    const ok = await withTimeout(
      globalData.set("nickFormats_" + botID, formats, "data").then(() => true),
      8000, false);
    return ok === true;
  } catch (_) { return false; }
}

// The group's saved format, or null when it uses the default.
async function getGroupNickFormat(globalData, botID, threadID) {
  try {
    const formats = await loadNickFormats(globalData, String(botID || BOT_ID));
    const format = formats[String(threadID)];
    return format && /\[name\]/i.test(format) ? String(format) : null;
  } catch (_) { return null; }
}

async function canUse(event, api, globalData) {
  const senderID = String(event.senderID);
  if (senderID === OWNER_ID
    || (process.env.BOT_EXTRA_OWNER && senderID === String(process.env.BOT_EXTRA_OWNER)))
    return true;
  let access = global.__oxyAccess || {};
  try {
    access = await withTimeout(
      globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}),
      5000, access) || {};
  } catch (_) {}
  return (access[String(event.threadID)] || []).map(String).includes(senderID);
}

async function safeReply(message, text) {
  try { await withTimeout(message.reply(text), 10000, null); } catch (_) {}
}

// Same apply behaviour as -fixnick: every member except bot + owner,
// real name from thread info first, 1.5s gap between changes.
async function applyToAll({ event, api, message, usersData }, format) {
  const botID = String(api.getCurrentUserID() || BOT_ID);
  const info = await withTimeout(api.getThreadInfo(event.threadID), 15000, null);
  if (!info || !Array.isArray(info.participantIDs)) return null;

  const adminIDs = (info.adminIDs || []).map(a => String(a?.id ?? a));
  const botIsAdmin = adminIDs.length ? adminIDs.includes(botID) : null;

  const ids = info.participantIDs
    .map(String)
    .filter(id => id !== BOT_ID && id !== botID && id !== OWNER_ID
      && !(process.env.BOT_EXTRA_OWNER && id === String(process.env.BOT_EXTRA_OWNER)));

  await safeReply(message, `⏳ ${ids.length} jon-er nickname set korchi...`
    + (botIsAdmin === false ? "\n⚠️ Bot ei group-e admin na, tai nickname bodlate nao parte pare." : ""));

  const nameMap = {};
  for (const u of info.userInfo || []) {
    if (u && u.id && u.name) nameMap[String(u.id)] = u.name;
  }
  let done = 0, failed = 0, consecutiveFailed = 0;
  for (let i = 0; i < ids.length; i++) {
    if (global.botStopped) { failed += ids.length - i; break; }
    // Stop hammering Facebook when every change is failing (bot not
    // admin / session blocked) — that burst triggers checkpoints.
    if (consecutiveFailed >= 5) { failed += ids.length - i; break; }
    const id = ids[i];
    try {
      let name = nameMap[id];
      if (!name) {
        const ui = await withTimeout(api.getUserInfo(id), 8000, null);
        name = ui?.[id]?.name || ui?.name;
      }
      if (!name && usersData?.getName)
        name = await withTimeout(usersData.getName(id), 5000, null);
      if (!name) { failed++; consecutiveFailed++; continue; }
      const ok = await withTimeout(
        Promise.resolve(api.changeNickname(applyNickFormat(format, name), event.threadID, id)).then(() => true),
        15000, false);
      if (ok === true) { done++; consecutiveFailed = 0; }
      else { failed++; consecutiveFailed++; }
    } catch (err) {
      console.error("[NICKFORMAT] Error:", err);
      failed++; consecutiveFailed++;
    }
    if (i < ids.length - 1) await sleep(2000);
  }
  return { done, failed, botIsAdmin };
}

function countReport(result, saved) {
  if (!result)
    return "⚠️ Group-er member list paoa jay ni, tai nickname set kora jay ni. Format save thakle pore -fixnick dile set hobe."
      + (saved ? "" : "\n⚠️ Format save-o hoy ni, restart hole thakbe na.");
  let msg = `✅ Nickname set hoye geche: ${result.done} jon`;
  if (result.failed)
    msg += `\n❌ Hoy ni: ${result.failed} jon`
      + (result.botIsAdmin === false
        ? " (bot ei group-e admin na, admin korle hobe)"
        : " (bot admin na thakle hobe na)");
  if (!saved)
    msg += "\n⚠️ Kintu format save hoy ni, restart hole ager format-e fire jabe.";
  return msg;
}

module.exports = {
  config: {
    name: "nickformat",
    version: "1.0",
    author: "Excited OVI",
    countDown: 10,
    role: 0,
    category: "admin",
    description: { en: "Set this group's own nickname format, e.g. -nickformat 𝐎𝐝𝐯𝐞𝐫𝐬 [name]🌌 (owner / oxyaccs)" },
    guide: { en: "{pn} 𝐎𝐝𝐯𝐞𝐫𝐬 [name]🌌 — ei group-er sobar nickname ei format-e set hobe\n{pn} — ekhonkar format dekhabe\n{pn} reset — default format-e firbe" }
  },

  onStart: async ({ event, api, message, args, usersData, globalData }) => {
    if (global.botStopped) return;
    if (event.isGroup === false)
      return safeReply(message, "⚠️ -nickformat group-e use koro, inbox-e na.");
    if (!(await canUse(event, api, globalData)))
      return safeReply(message, "😤 এটা শুধু আমার boss ব্যবহার করতে পারবে!");

    const botID = String(api.getCurrentUserID() || BOT_ID);
    const threadID = String(event.threadID);
    const formats = await loadNickFormats(globalData, botID);
    const current = formats[threadID] && /\[name\]/i.test(formats[threadID])
      ? String(formats[threadID]) : null;

    // Keep the format exactly as typed (spacing included).
    let raw = String(event.body || "").trim().replace(/^\S*nickformat\b/i, "").trim();
    if (!raw && args?.length) raw = args.join(" ").trim();

    if (!raw) {
      return safeReply(message,
        `📌 Ei group-er nickname format: ${current || DEFAULT_FORMAT + " (default)"}\n`
        + "Notun format dite: -nickformat 𝐎𝐝𝐯𝐞𝐫𝐬 [name]🌌\n"
        + "[name]-er jaygay sobar asol nam bosbe.\n"
        + "Default-e firte: -nickformat reset");
    }

    if (/^(reset|off)$/i.test(raw)) {
      delete formats[threadID];
      const saved = await saveNickFormats(globalData, botID, formats);
      const result = await applyToAll({ event, api, message, usersData }, null);
      return safeReply(message,
        `↩️ Format reset, default-e fire geche: ${DEFAULT_FORMAT}\n` + countReport(result, saved));
    }

    if (!/\[name\]/i.test(raw)) {
      return safeReply(message,
        "⚠️ Format-e [name] thaktei hobe, na hole nam bosbe kothay?\n"
        + "Example: -nickformat 𝐎𝐝𝐯𝐞𝐫𝐬 [name]🌌");
    }
    if ([...raw].length > MAX_FORMAT_LENGTH) {
      return safeReply(message,
        `⚠️ Format onek lomba (${[...raw].length} character), sorbochcho ${MAX_FORMAT_LENGTH} character dao.`);
    }

    formats[threadID] = raw;
    const saved = await saveNickFormats(globalData, botID, formats);
    const result = await applyToAll({ event, api, message, usersData }, raw);
    return safeReply(message,
      `✅ Ei group-er nickname format set: ${raw}\n` + countReport(result, saved));
  }
};

// Shared with -fixnick and the welcome member-add nickname.
module.exports.DEFAULT_FORMAT = DEFAULT_FORMAT;
module.exports.applyNickFormat = applyNickFormat;
module.exports.getGroupNickFormat = getGroupNickFormat;
module.exports.loadNickFormats = loadNickFormats;
module.exports.saveNickFormats = saveNickFormats;
