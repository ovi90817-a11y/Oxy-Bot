// -allow @member oxz7 [7d]   grant one personal command (all groups)
// -allow @member oxz         grant the whole command incl. aliases
// -disallow @member oxz7     take it back   (-disallow @member all)
// -allowlist [@member]       who has what   (main owner only)
// -myallow                   your own grants
// Only the main owner can grant/revoke; a granted member cannot pass
// permission on, and admin/system/money/bot-control commands can
// never be granted here.
const personalAccess = require("../../bot/handler/personalAccess");

const OWNER_ID = personalAccess.MAIN_OWNER_ID;
// Never grantable, even if a command's role is 0 with an internal
// owner check (stop/start/kick/nickname/money/bot-control/spam).
const NEVER_GRANT = new Set(["stop","start","out","kick","ban","unban","adminonly",
  "oxyaccs","allow","disallow","allowlist","myallow","removemoney","addmoney",
  "oxyadd","supportgc","autoreact","fixnick","setnick","nickformat","mention",
  "kickall","oxykk","restart","eval","filecmd","getfbstate","admin","setting",
  "whitelist","backupdata","install","update","cmd","delete","pending","join",
  "allbox","notification","setavt","shortcut","accept","onlyadminbox",
  "antichangeinfobox","ignoreonlyad","ignoreonlyadbox","startgroup","stopgroup",
  "group_refresh","buzz","webss"]);

function invokedMode(event) {
  const first = String(event.body || "").trim().split(/\s+/)[0] || "";
  return personalAccess.normalizeToken(first);
}

function resolveCommand(token) {
  const commands = global.GoatBot?.commands;
  const aliases = global.GoatBot?.aliases;
  if (!commands) return null;
  if (commands.has(token)) return commands.get(token);
  const canonical = aliases?.get(token);
  return canonical ? commands.get(canonical) : null;
}

function parseDuration(token) {
  const m = String(token || "").match(/^(\d+)(m|h|d)$/i);
  if (!m) return null;
  const n = Math.min(Number(m[1]), m[2].toLowerCase() === "d" ? 365 : m[2].toLowerCase() === "h" ? 8760 : 525600);
  const unitMs = { m: 60000, h: 3600000, d: 86400000 }[m[2].toLowerCase()];
  return Date.now() + n * unitMs;
}

function expiryText(grant) {
  if (!grant?.expiresAt) return "permanent";
  const leftMs = Number(grant.expiresAt) - Date.now();
  if (leftMs <= 0) return "expired";
  const days = Math.floor(leftMs / 86400000);
  const hours = Math.floor((leftMs % 86400000) / 3600000);
  const mins = Math.floor((leftMs % 3600000) / 60000);
  if (days) return `${days}d ${hours}h left`;
  if (hours) return `${hours}h ${mins}m left`;
  return `${Math.max(mins, 1)}m left`;
}

module.exports = {
  config: {
    name: "allow",
    aliases: ["disallow", "allowlist", "myallow", "permit", "unpermit"],
    version: "1.0",
    author: "Excited OVI",
    countDown: 3,
    role: 0,
    category: "admin",
    description: { en: "Grant a member one personal command in all groups (main owner only)" },
    guide: { en: "{pn} @member oxz7 [7d] | -disallow @member oxz7 | -allowlist | -myallow" }
  },

  onStart: async ({ event, message, args, globalData, api, usersData }) => {
    const mode = invokedMode(event);
    const senderID = String(event.senderID || "");
    const isMainOwner = senderID === OWNER_ID;
    let botID = "default";
    try { botID = String(api.getCurrentUserID()); } catch (_) {}

    const grants = personalAccess.pruneExpired(await personalAccess.loadAccess(globalData, botID));

    if (mode === "myallow") {
      const mine = grants[senderID] || {};
      const tokens = Object.keys(mine);
      if (!tokens.length) return message.reply("তোমাকে এখনো কোনো personal command-এর permission দেওয়া হয়নি।");
      return message.reply("🔑 তুমি এই commandগুলো সব group-এ ব্যবহার করতে পারবে:\n" +
        tokens.map(t => `• -${t} (${expiryText(mine[t])})`).join("\n"));
    }

    if (!isMainOwner)
      return message.reply("😤 Permission শুধু আমার boss দিতে/তুলতে পারবে!");

    const mentions = event.mentions || {};
    const mentionIDs = Object.keys(mentions).map(String).filter(id => id !== botID);
    const numericID = (args || []).map(String).find(a => /^\d{6,}$/.test(a));
    const targetID = mentionIDs[0] ||
      (event.messageReply?.senderID ? String(event.messageReply.senderID) : null) ||
      numericID || null;

    if (mode === "allowlist") {
      const showUser = (userID) => {
        const userGrants = grants[userID] || {};
        const tokens = Object.keys(userGrants);
        if (!tokens.length) return null;
        const name = userGrants[tokens[0]]?.name || `User ${userID}`;
        return `👤 ${name}\n` + tokens.map(t => `   • -${t} (${expiryText(userGrants[t])})`).join("\n");
      };
      if (targetID) {
        const block = showUser(String(targetID));
        return message.reply(block || "এই member-কে কোনো personal command-এর permission দেওয়া হয়নি।");
      }
      const blocks = Object.keys(grants).map(showUser).filter(Boolean);
      if (!blocks.length) return message.reply("এখনো কাউকে কোনো personal command-এর permission দেওয়া হয়নি।\nদিতে: -allow @member oxz7");
      return message.reply(`🔑 Personal command permission (${blocks.length} জন, সব group-এ):\n\n${blocks.join("\n\n")}`);
    }

    if (!targetID)
      return message.reply("এভাবে লিখো:\n• -allow @member oxz7\n• -allow @member oxz 7d\n• -disallow @member oxz7\nMember group-এ না থাকলে তার ID দাও: -allow <userID> oxz7");
    if (String(targetID) === botID) return message.reply("Bot-কে permission দেওয়ার দরকার নেই 😅");
    if (String(targetID) === OWNER_ID) return message.reply("Boss-এর সব command এমনিতেই চলবে 😎");

    let targetName = mentions[targetID] || null;
    if (!targetName && usersData?.getName) {
      try { targetName = await usersData.getName(targetID); } catch (_) {}
    }
    targetName = String(targetName || `User ${targetID}`).replace(/^@/, "");

    const rawTokens = (args || []).map(a => personalAccess.normalizeToken(a)).filter(Boolean);
    let expiresAt = 0;
    const commandTokens = [];
    let wantAll = false;
    for (const token of rawTokens) {
      if (/^\d{6,}$/.test(token)) continue;              // target userID
      const dur = parseDuration(token);
      if (dur) { expiresAt = dur; continue; }
      if (token === "permanent" || token === "forever") { expiresAt = 0; continue; }
      if (token === "all") { wantAll = true; continue; }
      if (resolveCommand(token)) commandTokens.push(token);
    }

    if (mode === "disallow" || mode === "unpermit") {
      const userGrants = grants[String(targetID)] || {};
      if (wantAll) {
        const had = Object.keys(userGrants).length;
        delete grants[String(targetID)];
        await personalAccess.saveAccess(globalData, botID, grants);
        return message.reply(had
          ? `🔒 ${targetName}-এর সব personal command permission তুলে নেওয়া হয়েছে।`
          : `${targetName}-এর কোনো permission ছিল না।`);
      }
      if (!commandTokens.length)
        return message.reply("কোন command তুলবে লিখো: -disallow @member oxz7\nসব তুলতে: -disallow @member all");
      const removed = [];
      for (const token of commandTokens) {
        if (userGrants[token]) { delete userGrants[token]; removed.push(token); }
      }
      if (!Object.keys(userGrants).length) delete grants[String(targetID)];
      else grants[String(targetID)] = userGrants;
      await personalAccess.saveAccess(globalData, botID, grants);
      return message.reply(removed.length
        ? `🔒 ${targetName} এখন আর ${removed.map(t => "-" + t).join(", ")} ব্যবহার করতে পারবে না।`
        : `${targetName}-এর ওই command-এর permission ছিল না।`);
    }

    // ---- grant ----
    if (!commandTokens.length)
      return message.reply("কোন command দেবে লিখো: -allow @member oxz7\nসময় দিতে চাইলে শেষে 7d / 12h / 30m লিখো।");
    const granted = [];
    const refused = [];
    const alreadyPublic = [];
    for (const token of [...new Set(commandTokens)]) {
      const command = resolveCommand(token);
      const canonical = String(command?.config?.name || token).toLowerCase();
      const role = typeof command.config.role === "number" ? command.config.role : 0;
      if (NEVER_GRANT.has(canonical) || NEVER_GRANT.has(token)) { refused.push(token); continue; }
      if (role === 0 && !personalAccess.isPersonalCommand(command)) { alreadyPublic.push(token); continue; }
      if (!personalAccess.isPersonalCommand(command)) { refused.push(token); continue; }
      grants[String(targetID)] = grants[String(targetID)] || {};
      grants[String(targetID)][token] = {
        name: targetName,
        canonical,
        grantedBy: senderID,
        grantedAt: Date.now(),
        expiresAt: expiresAt || 0
      };
      granted.push(token);
    }
    if (granted.length) await personalAccess.saveAccess(globalData, botID, grants);

    const lines = [];
    if (granted.length)
      lines.push(`🔑 ${targetName} এখন সব group-এ ${granted.map(t => "-" + t).join(", ")} ব্যবহার করতে পারবে (${expiresAt ? expiryText({ expiresAt }) : "permanent"})।\nসে অন্য কাউকে এই permission দিতে পারবে না।`);
    if (alreadyPublic.length)
      lines.push(`ℹ️ ${alreadyPublic.map(t => "-" + t).join(", ")} এমনিতেই সবাই ব্যবহার করতে পারে, permission লাগবে না।`);
    if (refused.length)
      lines.push(`⛔ ${refused.map(t => "-" + t).join(", ")} দেওয়া যাবে না — শুধু personal command দেওয়া যায়: -oxz, -oxz1…-oxz9, -oxzk, -ntg, -welcome, -help`);
    return message.reply(lines.join("\n\n"));
  }
};
