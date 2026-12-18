const axios = require("axios");
module.exports.config = {
  name: "tempmail", aliases: ["tm"], version: "5.0", role: 0, countDown: 5,
  author: "Excited OVI", usePrefix: true,
  description: "Temp mail inbox & OTP viewer",
  category: "media",
  guide: { en: "{pn} — new temp mail\n{pn} inbox <email> — check inbox" }
};
const API = "https://api.mail.tm";
const emailAccounts = {};
const http = axios.create({ timeout: 30000 });
function membersOf(data) { return Array.isArray(data) ? data : ((data && data["hydra:member"]) || []); }
async function withRetry(fn, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) { last = e; await new Promise(r => setTimeout(r, 1500)); }
  }
  throw last;
}
module.exports.onStart = async ({ api, event, args }) => {
  try {
    if (args[0] && args[0].toLowerCase() === "inbox") {
      const email = (args[1] || "").trim().toLowerCase();
      if (!email) return api.sendMessage("❌ Email দাও। Example: tempmail inbox abc@xyz.com", event.threadID, event.messageID);
      if (!emailAccounts[email]) return api.sendMessage("❌ এই email bot দিয়ে বানানো না, অথবা bot restart-এ মুছে গেছে। নতুন বানাও: tempmail", event.threadID, event.messageID);
      const tokenRes = await withRetry(() => http.post(`${API}/token`, { address: email, password: emailAccounts[email] }));
      const token = tokenRes.data && tokenRes.data.token;
      if (!token) throw new Error("no token");
      const inbox = await withRetry(() => http.get(`${API}/messages?page=1`, { headers: { Authorization: `Bearer ${token}` } }));
      const msgs = membersOf(inbox.data);
      if (!msgs.length) return api.sendMessage("📭 এখনো কোনো message আসেনি। একটু পরে আবার check করো।", event.threadID, event.messageID);
      let out = "📬 Inbox Messages:\n\n";
      for (const msg of msgs.slice(0, 5)) {
        out += `📩 From: ${msg.from && msg.from.address}\n📌 Subject: ${msg.subject || "No Subject"}\n✉️ ${(msg.intro || "").replace(/<[^>]+>/g, "")}\n\n`;
      }
      return api.sendMessage(out.trim(), event.threadID, event.messageID);
    }
    const domainRes = await withRetry(() => http.get(`${API}/domains`));
    const members = membersOf(domainRes.data);
    const domain = members[0] && members[0].domain;
    if (!domain) throw new Error("no domain");
    const randomName = Math.random().toString(36).substring(2, 12) + Math.floor(Math.random() * 1000);
    const email = `${randomName}@${domain}`;
    const password = "Juice" + Math.random().toString(36).substring(2, 12) + "9!";
    await withRetry(() => http.post(`${API}/accounts`, { address: email, password }));
    emailAccounts[email.toLowerCase()] = password;
    return api.sendMessage(`📩 তোমার Temp Mail:\n\n${email}\n\nInbox check করতে:\ntempmail inbox ${email}`, event.threadID, event.messageID);
  } catch (err) {
    console.error("tempmail error:", err.message);
    return api.sendMessage("❌ Temp mail বানানো যায়নি, server busy। আবার চেষ্টা করো।", event.threadID, event.messageID);
  }
};
