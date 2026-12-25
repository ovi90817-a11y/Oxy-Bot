const moment = require("moment-timezone");

const UNAVAILABLE = "⚠️ এই command এখন কাজ করছে না (Facebook API বদলে গেছে), পরে আবার চেষ্টা করো।";

function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}
const httpPostTimeout = (api, url, form) =>
  withTimeout(Promise.resolve(api.httpPost(url, form)).then(r => r), 20000, null);

function parseJSONSafe(res) {
  try { return typeof res === "string" ? JSON.parse(res) : res; }
  catch (e) { return null; }
}

module.exports = {
  config: {
    name: "accept",
    aliases: ['acp'],
    version: "1.1",
    author: "Excited OVI",
    countDown: 8,
    role: 2,
    shortDescription: "accept users",
    longDescription: "Accept/delete pending friend requests of the bot account",
    category: "Utility",
    guide: { en: "{pn} — list pending friend requests, then reply: add|del <number|all>" }
  },

  onReply: async function ({ message, Reply, event, api, commandName }) {
    try {
      const { author, listRequest, messageID } = Reply || {};
      if (author !== event.senderID) return;
      if (typeof api.httpPost !== "function")
        return api.sendMessage(UNAVAILABLE, event.threadID, event.messageID);
      if (!Array.isArray(listRequest) || !listRequest.length)
        return api.sendMessage("⚠️ List-টা আর নেই, আবার -acp দাও।", event.threadID, event.messageID);

      const args = (event.body || "").trim().toLowerCase().split(/\s+/);
      if (Reply.unsendTimeout) clearTimeout(Reply.unsendTimeout);

      let friendlyName, docId;
      if (args[0] === "add") {
        friendlyName = "FriendingCometFriendRequestConfirmMutation";
        docId = "3147613905362928";
      } else if (args[0] === "del") {
        friendlyName = "FriendingCometFriendRequestDeleteMutation";
        docId = "4108254489275063";
      } else {
        return api.sendMessage("Reply দাও: <add | del> <number | all>\nExample: add all", event.threadID, event.messageID);
      }

      const targetIDs = args[1] === "all" ? listRequest.map((_, idx) => idx + 1) : args.slice(1);
      if (!targetIDs.length)
        return api.sendMessage("কোন number? Example: add 1 অথবা add all", event.threadID, event.messageID);

      const finalSuccess = [], finalFailed = [];
      for (const stt of targetIDs) {
        const user = listRequest[parseInt(stt) - 1];
        const node = user && user.node;
        if (!node || !node.id) { finalFailed.push(`#${stt} (পাওয়া যায়নি)`); continue; }
        try {
          const form = {
            av: api.getCurrentUserID(),
            fb_api_caller_class: "RelayModern",
            fb_api_req_friendly_name: friendlyName,
            doc_id: docId,
            variables: JSON.stringify({
              input: {
                source: "friends_tab",
                actor_id: api.getCurrentUserID(),
                client_mutation_id: Math.random().toString(36).substring(2, 15),
                friend_requester_id: node.id
              },
              scale: 3,
              refresh_num: 0
            })
          };
          const res = await httpPostTimeout(api, "https://www.facebook.com/api/graphql/", form);
          const data = parseJSONSafe(res);
          if (!data || data.errors) finalFailed.push(node.name || node.id);
          else finalSuccess.push(node.name || node.id);
        } catch (e) {
          console.error("acp onReply:", e.message);
          finalFailed.push(node.name || node.id);
        }
      }

      let resultMsg = "";
      if (finalSuccess.length)
        resultMsg += `✅ ${args[0] === "add" ? "Accepted" : "Deleted"}: ${finalSuccess.length} user(s)\n${finalSuccess.join("\n")}`;
      if (finalFailed.length)
        resultMsg += `${resultMsg ? "\n" : ""}❌ Failed: ${finalFailed.length} user(s)\n${finalFailed.join("\n")}`;
      if (!resultMsg) resultMsg = "কাউকে process করা যায়নি।";
      if (messageID) Promise.resolve(api.unsendMessage(messageID)).catch(() => {});
      return api.sendMessage(resultMsg, event.threadID);
    } catch (err) {
      console.error("acp onReply fatal:", err.message);
      try { return api.sendMessage(UNAVAILABLE, event.threadID, event.messageID); } catch (e) {}
    }
  },

  onStart: async function ({ event, api, commandName }) {
    try {
      if (typeof api.httpPost !== "function")
        return api.sendMessage(UNAVAILABLE, event.threadID, event.messageID);
      const form = {
        av: api.getCurrentUserID(),
        fb_api_req_friendly_name: "FriendingCometFriendRequestsRootQueryRelayPreloader",
        fb_api_caller_class: "RelayModern",
        doc_id: "4499164963466303",
        variables: JSON.stringify({ input: { scale: 3 } })
      };
      const response = await httpPostTimeout(api, "https://www.facebook.com/api/graphql/", form);
      const parsed = parseJSONSafe(response);
      const listRequest = (parsed && parsed.data && parsed.data.viewer &&
        parsed.data.viewer.friending_possibilities &&
        parsed.data.viewer.friending_possibilities.edges) || null;
      if (!listRequest)
        return api.sendMessage(UNAVAILABLE, event.threadID, event.messageID);
      if (listRequest.length === 0)
        return api.sendMessage("📭 কোনো pending friend request নেই।", event.threadID, event.messageID);

      let msg = "📩 Pending friend requests:";
      listRequest.forEach((user, i) => {
        const node = (user && user.node) || {};
        msg += `\n\n${i + 1}. Name: ${node.name || "?"}` +
          `\nID: ${node.id || "?"}` +
          (node.url ? `\nURL: ${String(node.url).replace("www.facebook", "fb")}` : "") +
          `\nTime: ${moment().tz("Asia/Dhaka").format("DD/MM/YYYY HH:mm:ss")}`;
      });
      const countDown = (this.config && this.config.countDown) || 60;
      api.sendMessage(
        `${msg}\n\nReply দাও: <add | del> <number | all>`,
        event.threadID,
        (e, info) => {
          if (e || !info || !info.messageID) return;
          try {
            global.GoatBot.onReply.set(info.messageID, {
              commandName,
              messageID: info.messageID,
              listRequest,
              author: event.senderID,
              unsendTimeout: setTimeout(() => {
                Promise.resolve(api.unsendMessage(info.messageID)).catch(() => {});
              }, Math.max(countDown, 60) * 1000)
            });
          } catch (err) { console.error("acp onReply register:", err.message); }
        },
        event.messageID
      );
    } catch (error) {
      console.error("acp onStart:", error.message);
      try { api.sendMessage(UNAVAILABLE, event.threadID, event.messageID); } catch (e) {}
    }
  }
};
