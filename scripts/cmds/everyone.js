// "সবাইকে গ্রুপে active আসতে বলো" trigger -> @everyone mention N times.
// Examples: "Sobaike Grupe Active Aste Bolo" (5 bar), "... Bolo 5", "... Bolo 10", "... Bolo ১০ বার"
// Bare trigger also works: "active" (5 bar), "active 5", "active 10"
const BOT_ID = "61597787847467";
const DEFAULT_COUNT = 5;
const MAX_COUNT = 20;
const DELAY_MS = 1000;
const COOLDOWN_MS = 60000; // per thread, anyone can trigger

const BN_DIGITS = { "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9" };
const toLatinDigits = s => s.replace(/[০-৯]/g, d => BN_DIGITS[d]);

// Returns count (1..20) if body is the trigger phrase, else null.
function parseTrigger(rawBody) {
  if (!rawBody) return null;
  const body = toLatinDigits(String(rawBody).trim().toLowerCase());
  if (!body || body.startsWith("-")) return null;

  // Bare trigger: whole message is just "active" / "active N" (optional "bar"/"বার").
  const bareMatch = body.match(/^active(?:\s+(\d+)(?:\s*(?:bar|বার))?)?\s*[!.]*$/);
  if (bareMatch) {
    let n = bareMatch[1] ? parseInt(bareMatch[1], 10) : DEFAULT_COUNT;
    if (!Number.isFinite(n) || n < 1) n = DEFAULT_COUNT;
    return Math.min(n, MAX_COUNT);
  }

  const hasEveryone = /(sobaike|shobaike|sobai\s*ke|shobai\s*ke|সবাইকে|everyone)/.test(body);
  const hasActive = /(active|একটিভ|অ্যাক্টিভ|aktive)/.test(body);
  const hasBolo = /(bolo|bolte|বলো|বলতে)/.test(body);
  if (!hasEveryone || !hasActive || !hasBolo) return null;

  let n = DEFAULT_COUNT;
  const barMatch = body.match(/(\d+)\s*(bar|বার)/);
  const tailMatch = body.match(/(\d+)\s*[!.]*\s*$/);
  if (barMatch) n = parseInt(barMatch[1], 10);
  else if (tailMatch) n = parseInt(tailMatch[1], 10);
  if (!Number.isFinite(n) || n < 1) n = DEFAULT_COUNT;
  return Math.min(n, MAX_COUNT);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function sendEveryone({ api, event, message }, count) {
  const { threadID, senderID } = event;
  let participantIDs = event.participantIDs || [];
  if (!participantIDs.length && api && api.getThreadInfo) {
    try {
      const info = await api.getThreadInfo(threadID);
      participantIDs = info.participantIDs || [];
    } catch (_) { /* fall through, send without mentions */ }
  }
  const ids = participantIDs.filter(id => String(id) !== BOT_ID && String(id) !== String(senderID));

  for (let k = 0; k < count; k++) {
    // Mention pattern from all.js: one mention entry per member,
    // tag = single body char at that member's index.
    let body = "@everyone sobai group e active aso please, sobai active thako ekhon!";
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
    if (api && api.sendMessage) await api.sendMessage(payload, threadID);
    else await message.send(payload);
    if (k < count - 1) await sleep(DELAY_MS);
  }
}

function tryClaim(threadID) {
  global.__everyoneLast ??= {};
  global.__everyoneRunning ??= {};
  const now = Date.now();
  if (global.__everyoneRunning[threadID]) return false;
  if (global.__everyoneLast[threadID] && now - global.__everyoneLast[threadID] < COOLDOWN_MS) return false;
  global.__everyoneLast[threadID] = now;
  global.__everyoneRunning[threadID] = true;
  return true;
}

async function run(ctx, count) {
  const { threadID } = ctx.event;
  if (!tryClaim(threadID)) return;
  try {
    await sendEveryone(ctx, count);
  } catch (_) {
    // stay silent on send failure, cooldown already applied
  } finally {
    delete global.__everyoneRunning[threadID];
  }
}

module.exports = {
  config: {
    name: "everyone",
    version: "1.2",
    author: "Excited OVI",
    countDown: 5,
    role: 0,
    category: "box chat",
    description: { en: "Sobai ke group e active aste bolo - @everyone mention N bar" },
    guide: { en: "Chat e lekho: active [number]\nOr: Sobaike Grupe Active Aste Bolo [number]\nOr {pn} [number]" }
  },

  onStart: async (ctx) => {
    const { event, args } = ctx;
    if (event.isGroup === false) return;
    let n = parseInt(toLatinDigits(String((args && args[0]) || "")), 10);
    if (!Number.isFinite(n) || n < 1) n = DEFAULT_COUNT;
    await run(ctx, Math.min(n, MAX_COUNT));
  },

  onChat: async (ctx) => {
    const { event } = ctx;
    if (global.botStopped) return;
    if (String(event.senderID) === BOT_ID) return;
    if (event.isGroup === false) return;
    const count = parseTrigger(event.body);
    if (!count) return;

    // dedupe same message delivered twice
    global.__everyoneSeen ??= {};
    const key = event.threadID + ":" + (event.messageID || event.body);
    const now = Date.now();
    if (global.__everyoneSeen[key] && now - global.__everyoneSeen[key] < 15000) return;
    global.__everyoneSeen[key] = now;

    await run(ctx, count);
  },

  _parseTrigger: parseTrigger
};
