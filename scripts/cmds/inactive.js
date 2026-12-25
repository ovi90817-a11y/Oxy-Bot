function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cleanName = (name, id) => String(name || id).replace(/\s+/g, " ").trim().slice(0, 60) || String(id);

module.exports = {
  config: {
    name: "inactive",
    version: "2.0",
    author: "Excited OVI",
    countDown: 10,
    role: 1,
    category: "box chat",
    description: { en: "List or remove the most inactive group members" },
    guide: { en: "{pn} = list top 10 inactive\n{pn} 10 = remove top 10 inactive members (max 50)" }
  },

  onStart: async ({ message, event, args, threadsData, api }) => {
    const botID = String(api.getCurrentUserID());
    const owners = new Set(["61596098282639"]);
    if (process.env.BOT_EXTRA_OWNER) owners.add(String(process.env.BOT_EXTRA_OWNER));

    let removeCount = null;
    if (args[0] !== undefined) {
      removeCount = Number.parseInt(args[0], 10);
      if (!Number.isInteger(removeCount) || removeCount < 1)
        return message.reply("ব্যবহার:\n-inactive = সবচেয়ে inactive ১০ জনের list\n-inactive 10 = সবচেয়ে inactive ১০ জনকে remove");
      if (removeCount > 50)
        return message.reply("⛔ একবারে সর্বোচ্চ ৫০ জন remove করা যাবে। যেমন: -inactive 10");
    }

    const td = await withTimeout(threadsData.get(event.threadID), 10000, null) || {};
    const ti = await withTimeout(api.getThreadInfo(event.threadID), 15000, null);
    if (!ti || !Array.isArray(ti.participantIDs))
      return message.reply("❌ Group member list আনা যায়নি। একটু পরে আবার চেষ্টা করো।");

    const adminIDs = new Set((ti.adminIDs || []).map(a => String(a?.id ?? a)));
    if (removeCount !== null && !adminIDs.has(botID))
      return message.reply("⛔ Remove করতে bot-কে আগে group admin বানাও।");

    const countByID = new Map();
    const nameByID = new Map();
    for (const m of td.members || []) {
      if (!m || m.userID === undefined) continue;
      countByID.set(String(m.userID), Number(m.count) || 0);
      if (m.name) nameByID.set(String(m.userID), m.name);
    }
    for (const u of ti.userInfo || []) {
      if (u && u.id !== undefined && u.name) nameByID.set(String(u.id), u.name);
    }

    // Rank every current participant. Someone absent from the bot's
    // message-count table has sent 0 counted messages since tracking.
    // Bot, owners, group admins and the command sender are never removed.
    const candidates = ti.participantIDs.map(String)
      .filter(id => id !== botID && !owners.has(id) && !adminIDs.has(id) && id !== String(event.senderID))
      .map(id => ({ id, name: cleanName(nameByID.get(id), id), count: countByID.get(id) || 0 }))
      .sort((a, b) => a.count - b.count || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

    if (!candidates.length)
      return message.reply("✅ Remove করার মতো inactive member নেই। Admin/owner/bot বাদ দেওয়া হয়েছে।");

    const wanted = removeCount === null ? 10 : removeCount;
    const targets = candidates.slice(0, wanted);
    const list = targets.map((m, i) => `${i + 1}. ${m.name} — ${m.count} message`).join("\n");

    if (removeCount === null) {
      return message.reply(
        `😴 সবচেয়ে inactive ${targets.length} জন\n━━━━━━━━━━━━━━\n${list}\n━━━━━━━━━━━━━━\n` +
        `Remove করতে: -inactive ${targets.length}\n` +
        `(Count bot আসার পর থেকে; admin/owner/bot list-এ নেই)`
      );
    }

    await withTimeout(message.reply(
      `😴 সবচেয়ে inactive ${targets.length} জনকে remove করছি...\n━━━━━━━━━━━━━━\n${list}`
    ), 5000, null);

    const removed = [];
    const failed = [];
    for (const target of targets) {
      const ok = await withTimeout(
        Promise.resolve(api.removeUserFromGroup(target.id, event.threadID)).then(() => true),
        15000, false
      );
      if (ok === true) removed.push(target);
      else failed.push(target);
      await sleep(1200);
    }

    let msg = `✅ Inactive remove শেষ\nRemoved: ${removed.length}/${targets.length} জন`;
    if (removed.length)
      msg += `\n${removed.map((m, i) => `${i + 1}. ${m.name} — ${m.count} message`).join("\n")}`;
    if (failed.length)
      msg += `\n❌ Remove হয়নি ${failed.length} জন: ${failed.map(m => m.name).join(", ")}`;
    return message.reply(msg);
  }
};
