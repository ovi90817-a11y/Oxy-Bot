// Owner grants a member bot on/off access for THIS group only:
// -oxyaccs @member   (grant)   -oxyaccs remove @member   -oxyaccs list
const OWNER_ID = "61596098282639";
module.exports = {
  config: { name: "oxyaccs", aliases: ["oxyaccess"], version: "1.1", author: "Excited OVI",
    countDown: 3, role: 2, category: "admin",
    description: { en: "Give a member bot on/off access in this group (owner only)" },
    guide: { en: "{pn} @member | {pn} remove @member | {pn} list" } },
  onStart: async ({ event, message, args, globalData }) => {
    if (String(event.senderID) !== OWNER_ID) return;
    const threadID = String(event.threadID);
    let access = {};
    try { access = await globalData.get("oxyAccess", "data", {}) || {}; } catch (_) {}
    access[threadID] = access[threadID] || [];
    const save = async () => { try { await globalData.get("oxyAccess", "data", {}); await globalData.set("oxyAccess", access, "data"); } catch (_) {} };
    global.__oxyAccess = access;
    const mentions = event.mentions || {};
    const targetID = Object.keys(mentions)[0];
    const mode = String(args?.[0] || "").toLowerCase();
    if (mode === "list") {
      if (!access[threadID].length) return message.reply("এই group-এ কাউকে oxyaccs দেওয়া হয়নি।");
      return message.reply(`🔑 এই group-এ bot on/off করতে পারবে: ${access[threadID].length} জন`);
    }
    if (!targetID) return message.reply("এভাবে লিখো: -oxyaccs @member");
    const name = mentions[targetID] || "Member";
    if (mode === "remove" || mode === "off") {
      access[threadID] = access[threadID].filter(id => String(id) !== String(targetID));
      await save();
      return message.reply(`🔒 ${name}-এর oxyaccs তুলে নেওয়া হয়েছে। এখন সে এই group-এ kick, bot on/off, nickname কিছুই করতে পারবে না।`);
    }
    if (!access[threadID].map(String).includes(String(targetID))) access[threadID].push(String(targetID));
    await save();
    await message.reply(`🔑 ${name} এখন এই group-এ admin-এর মতো কাজ করতে পারবে:\n• -stop / -start — bot on/off\n• -kick @member — kick\n• -fixnick — সবার nickname\n• -setnick @member নাম — nickname`);
  }
};
