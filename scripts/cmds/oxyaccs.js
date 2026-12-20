// Owner grants a member bot on/off access for THIS group only:
// -oxyaccs @member   (grant)   -oxyaccs remove @member   -oxyaccs list
const OWNER_ID = "61596098282639";
module.exports = {
  config: { name: "oxyaccs", aliases: ["oxyaccess"], version: "1.3", author: "Excited OVI",
    countDown: 3, role: 2, category: "admin",
    description: { en: "Give a member bot on/off access in this group (owner only)" },
    guide: { en: "{pn} @member | {pn} remove @member | {pn} list" } },
  onStart: async ({ event, message, args, globalData, api }) => {
    const _botID = String(api.getCurrentUserID());
    const _mentionedBots = Object.keys(event.mentions || {}).map(String).filter(id => ["61597787847467","61597675445340"].includes(id));
    if (_mentionedBots.length && !_mentionedBots.includes(_botID)) return;
    if (!(String(event.senderID) === OWNER_ID || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)))) return;
    // Remote: -oxyaccs <groupID> <userID>  |  -oxyaccs remove <groupID> <userID>
    const nums = (args || []).filter(a => /^\d{6,}$/.test(String(a)));
    const remote = nums.length >= 2;
    const threadID = remote ? String(nums[0]) : String(event.threadID);
    const remoteUserID = remote ? String(nums[1]) : null;
    let access = {};
    try { access = await globalData.get("oxyAccess_" + _botID, "data", {}) || {}; } catch (_) {}
    access[threadID] = access[threadID] || [];
    const save = async () => { try { await globalData.get("oxyAccess_" + _botID, "data", {}); await globalData.set("oxyAccess_" + _botID, access, "data"); } catch (_) {} };
    global.__oxyAccess = access;
    const mentions = event.mentions || {};
    const targetID = remoteUserID || Object.keys(mentions).find(id => !["61597787847467","61597675445340"].includes(String(id)));
    const mode = String(args?.[0] || "").toLowerCase();
    if (mode === "list") {
      if (!access[threadID].length) return message.reply("এই group-এ কাউকে oxyaccs দেওয়া হয়নি।");
      return message.reply(`🔑 এই group-এ bot on/off করতে পারবে: ${access[threadID].length} জন`);
    }
    if (!targetID) return message.reply("এভাবে লিখো: -oxyaccs @member\nGroup-এ না থাকলে: -oxyaccs <groupID> <userID>");
    const name = mentions[targetID] || (remote ? `User ${targetID}` : "Member");
    if (mode === "remove" || mode === "off") {
      access[threadID] = access[threadID].filter(id => String(id) !== String(targetID));
      await save();
      return message.reply(`🔒 ${name}-এর oxyaccs তুলে নেওয়া হয়েছে। এখন সে এই group-এ kick, bot on/off, nickname কিছুই করতে পারবে না।`);
    }
    if (!access[threadID].map(String).includes(String(targetID))) access[threadID].push(String(targetID));
    await save();
    await message.reply(`🔑 ${name} এখন ওই group-এ admin-এর মতো কাজ করতে পারবে:\n• -stop / -start — bot on/off\n• -kick @member — kick\n• -fixnick — সবার nickname\n• -setnick @member নাম — nickname`);
  }
};
