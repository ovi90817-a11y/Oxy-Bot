// Personal-command access grants (global: every group).
// The main owner grants one member one personal command, e.g.
//   -allow @member oxz7        (only -oxz7)
//   -allow @member oxz 7d      (all -oxz/-oxz1..-oxz9 for 7 days)
// Grants live in globalData under personalCommandAccess_<botID> and are
// cached in memory; the handler checks them only when a personal
// command would otherwise be denied by role.
const MAIN_OWNER_ID = "61596098282639";

// Canonical command names that may be granted. A command can also opt in
// with config.personalAccess = true. Everything else (admin/system/
// money/bot-control commands) can never be granted through -allow.
const PERSONAL_COMMANDS = new Set([
  "oxz",
  "oxzk",
  "ntg",
  "welcomecard",
  "help"
]);

function normalizeToken(token) {
  return String(token || "").trim().toLowerCase().replace(/^[-!./]+/, "");
}

function isPersonalCommand(command) {
  if (!command || !command.config) return false;
  return command.config.personalAccess === true ||
    PERSONAL_COMMANDS.has(String(command.config.name || "").toLowerCase());
}

function accessKey(botID) {
  return "personalCommandAccess_" + String(botID || "default");
}

function pruneExpired(grants, now = Date.now()) {
  if (!grants || typeof grants !== "object") return {};
  for (const userID of Object.keys(grants)) {
    const userGrants = grants[userID];
    if (!userGrants || typeof userGrants !== "object") { delete grants[userID]; continue; }
    for (const token of Object.keys(userGrants)) {
      const grant = userGrants[token] || {};
      if (grant.expiresAt && Number(grant.expiresAt) <= now) delete userGrants[token];
    }
    if (!Object.keys(userGrants).length) delete grants[userID];
  }
  return grants;
}

// A grant for the canonical name (e.g. "oxz") covers every alias
// (-oxz1..-oxz9); a grant for one alias (e.g. "oxz7") covers only it.
function hasAccess(grants, userID, invokedToken, canonicalName, now = Date.now()) {
  const userGrants = (grants || {})[String(userID || "")];
  if (!userGrants) return false;
  const invoked = normalizeToken(invokedToken);
  const canonical = normalizeToken(canonicalName);
  for (const token of [invoked, canonical]) {
    if (!token) continue;
    const grant = userGrants[token];
    if (grant && (!grant.expiresAt || Number(grant.expiresAt) > now)) return true;
  }
  return false;
}

async function loadAccess(globalData, botID) {
  const id = String(botID || "default");
  const cache = global.__personalCommandAccess;
  if (cache && cache.botID === id && cache.grants) return cache.grants;
  if (global.__personalCommandAccessLoading) {
    try { return await global.__personalCommandAccessLoading; } catch (_) { return {}; }
  }
  const loading = (async () => {
    let grants = {};
    try {
      grants = await globalData.get(accessKey(id), "data", {}) || {};
    } catch (_) { grants = {}; }
    grants = pruneExpired(grants);
    global.__personalCommandAccess = { botID: id, grants, loadedAt: Date.now() };
    return grants;
  })();
  global.__personalCommandAccessLoading = loading;
  try { return await loading; }
  finally { if (global.__personalCommandAccessLoading === loading) delete global.__personalCommandAccessLoading; }
}

async function saveAccess(globalData, botID, grants) {
  const id = String(botID || "default");
  const clean = pruneExpired(grants || {});
  global.__personalCommandAccess = { botID: id, grants: clean, loadedAt: Date.now() };
  // get() first so the key exists before set() (same pattern as oxyaccs).
  await globalData.get(accessKey(id), "data", {});
  await globalData.set(accessKey(id), clean, "data");
  return clean;
}

module.exports = {
  MAIN_OWNER_ID,
  PERSONAL_COMMANDS,
  normalizeToken,
  isPersonalCommand,
  pruneExpired,
  hasAccess,
  loadAccess,
  saveAccess
};
