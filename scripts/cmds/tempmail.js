const axios = require("axios");
module.exports.config = {
  name: "tempmail", aliases: ["tm"], version: "6.0", role: 0, countDown: 5,
  author: "Excited OVI", usePrefix: true,
  description: "Temp mail inbox & OTP viewer",
  category: "media",
  guide: { en: "{pn} — new temp mail\n{pn} inbox <email> — check inbox" }
};
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36" };
const http = axios.create({ timeout: 15000, headers: UA });
const accounts = {}; // email -> { provider, password?, sid? }
function membersOf(data) { return Array.isArray(data) ? data : ((data && data["hydra:member"]) || []); }

// --- mail.tm / mail.gw (same API shape) ---
async function createMailTm(base) {
  const domainRes = await http.get(`${base}/domains`);
  const domain = membersOf(domainRes.data)[0] && membersOf(domainRes.data)[0].domain;
  if (!domain) throw new Error("no domain");
  const name = Math.random().toString(36).substring(2, 12) + Math.floor(Math.random() * 1000);
  const email = `${name}@${domain}`;
  const password = "Juice" + Math.random().toString(36).substring(2, 12) + "9!";
  await http.post(`${base}/accounts`, { address: email, password });
  accounts[email.toLowerCase()] = { provider: base, password };
  return email;
}
async function inboxMailTm(base, email, password) {
  const tokenRes = await http.post(`${base}/token`, { address: email, password });
  const token = tokenRes.data && tokenRes.data.token;
  if (!token) throw new Error("no token");
  const inbox = await http.get(`${base}/messages?page=1`, { headers: { Authorization: `Bearer ${token}` } });
  return membersOf(inbox.data).slice(0, 5).map(m => ({
    from: m.from && m.from.address, subject: m.subject, body: (m.intro || "").replace(/<[^>]+>/g, "")
  }));
}
// --- guerrillamail ---
async function createGuerrilla() {
  const res = await http.get("https://api.guerrillamail.com/ajax.php", { params: { f: "get_email_address", lang: "en" } });
  const email = res.data && res.data.email_addr;
  if (!email || !res.data.sid_token) throw new Error("no guerrilla email");
  accounts[email.toLowerCase()] = { provider: "guerrilla", sid: res.data.sid_token };
  return email;
}
async function inboxGuerrilla(sid) {
  const res = await http.get("https://api.guerrillamail.com/ajax.php", { params: { f: "check_email", seq: 0, sid_token: sid } });
  const list = (res.data && res.data.list) || [];
  return list.slice(0, 5).map(m => ({ from: m.mail_from, subject: m.mail_subject, body: (m.mail_excerpt || "").replace(/<[^>]+>/g, "") }));
}

module.exports.onStart = async ({ api, event, args }) => {
  const send = (msg) => api.sendMessage(msg, event.threadID, event.messageID);
  try {
    if (args[0] && args[0].toLowerCase() === "inbox") {
      const email = (args[1] || "").trim().toLowerCase();
      if (!email) return send("❌ Email দাও। Example: tempmail inbox abc@xyz.com");
      const acc = accounts[email];
      if (!acc) return send("❌ এই email bot দিয়ে বানানো না, অথবা bot restart-এ মুছে গেছে। নতুন বানাও: tempmail");
      const msgs = acc.provider === "guerrilla"
        ? await inboxGuerrilla(acc.sid)
        : await inboxMailTm(acc.provider, email, acc.password);
      if (!msgs.length) return send("📭 এখনো কোনো message আসেনি। একটু পরে আবার check করো।");
      let out = "📬 Inbox Messages:\n\n";
      for (const m of msgs) out += `📩 From: ${m.from}\n📌 Subject: ${m.subject || "No Subject"}\n✉️ ${m.body}\n\n`;
      return send(out.trim());
    }
    const creators = [
      () => createMailTm("https://api.mail.tm"),
      () => createGuerrilla(),
      () => createMailTm("https://api.mail.gw")
    ];
    let email = null, last;
    for (const fn of creators) {
      try { email = await fn(); break; } catch (e) { last = e; console.error("tempmail attempt failed:", e.message); }
    }
    if (!email) throw last || new Error("all tempmail providers failed");
    return send(`📩 তোমার Temp Mail:\n\n${email}\n\nInbox check করতে:\ntempmail inbox ${email}`);
  } catch (err) {
    console.error("tempmail error:", err.message);
    return send("❌ Temp mail বানানো যায়নি, server busy। আবার চেষ্টা করো।");
  }
};
