const fs = require("fs-extra");
const axios = require("axios");
const path = require("path");

const cfg = global.GoatBot.config;

const GIF_ON = "https://files.catbox.moe/fdnbo4.gif";
const GIF_OFF = "https://files.catbox.moe/rq14fa.gif";

// Whitelist storage
const store = () => {
  const wl = (cfg.whiteListMode ||= {
    enable: false,
    whiteListIds: []
  });

  wl.whiteListIds = [
    ...new Set(
      (wl.whiteListIds || [])
        .map(String)
        .map(id => id.trim())
        .filter(Boolean)
    )
  ];

  return wl;
};

// Save config
const persist = () => {
  fs.writeFileSync(
    global.client.dirConfig,
    JSON.stringify(cfg, null, 2)
  );
};

// Select target users
const pickTargets = (event, args) => {
  const tagged = Object.keys(event.mentions || {});

  if (tagged.length) return tagged;

  if (event.messageReply) {
    return [String(event.messageReply.senderID)];
  }

  return args.filter(id => /^\d+$/.test(id));
};

// Get user names
const labelUsers = async (usersData, ids) => {
  const rows = await Promise.all(
    ids.map(async id => {
      let name = "Unknown";

      try {
        name = await usersData.getName(id);
      } catch (e) {}

      return ` ◈ ${name} ➜ ${id}`;
    })
  );

  return rows.join("\n");
};

// Direct GIF sender
async function sendWithGif(api, threadID, messageID, text, gifLink) {
  let stream;

  try {
    const response = await axios.get(gifLink, {
      responseType: "stream",
      timeout: 30000,
      maxRedirects: 5
    });

    stream = response.data;

    api.sendMessage(
      {
        body: text,
        attachment: stream
      },
      threadID,
      err => {
        if (err) {
          console.error("[WHITELIST GIF]", err);
          api.sendMessage(text, threadID);
        }
      },
      messageID
    );

  } catch (error) {
    console.error("[WHITELIST GIF ERROR]", error.message);

    if (stream && typeof stream.destroy === "function") {
      stream.destroy();
    }

    return api.sendMessage(text, threadID, null, messageID);
  }
}

module.exports = {
  config: {
    name: "whitelist",
    aliases: ["wl"],
    version: "2.0",
    author: "Excited OVI",
    countDown: 5,
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Manage whitelist mode and allowed users"
    },

    longDescription: {
      en: "Enable or disable whitelist mode and manage allowed users"
    },

    guide: {
      en:
        "{pn} on\n" +
        "{pn} off\n" +
        "{pn} add <UID | @tag | reply>\n" +
        "{pn} remove <UID | @tag | reply>\n" +
        "{pn} list"
    }
  },

  langs: {
    en: {
      on: "🟢 WHITELIST MODE IS NOW ON",
      off: "🔴 WHITELIST MODE IS NOW OFF",
      status: "📋 WHITELIST STATUS: %1",

      noTarget: "⚠️ Please provide a UID, tag someone or reply to a message.",

      added: "✅ SUCCESSFULLY ADDED %1 USER(S):\n%2",
      existed: "ℹ️ ALREADY WHITELISTED (%1):\n%2",

      removed: "🗑 SUCCESSFULLY REMOVED %1 USER(S):\n%2",
      missing: "ℹ️ NOT FOUND IN WHITELIST (%1):\n%2",

      list: "👥 WHITELIST USERS (%1):\n%2",
      empty: " (Nobody yet)"
    },

    bn: {
      on: "🟢 হোয়াইটলিস্ট মোড চালু হয়েছে",
      off: "🔴 হোয়াইটলিস্ট মোড বন্ধ হয়েছে",
      status: "📋 হোয়াইটলিস্ট স্ট্যাটাস: %1",

      noTarget: "⚠️ UID দিন, কাউকে ট্যাগ করুন অথবা রিপ্লাই দিন।",

      added: "✅ %1 জনকে যোগ করা হয়েছে:\n%2",
      existed: "ℹ️ আগে থেকেই আছে (%1):\n%2",

      removed: "🗑 %1 জনকে সরানো হয়েছে:\n%2",
      missing: "ℹ️ লিস্টে পাওয়া যায়নি (%1):\n%2",

      list: "👥 হোয়াইটলিস্ট সদস্য (%1):\n%2",
      empty: " (এখনো কেউ নেই)"
    }
  },

  onStart: async function ({
    message,
    args,
    event,
    usersData,
    getLang,
    api
  }) {
    const wl = store();

    const sub = (args[0] || "").toLowerCase();

    // ENABLE WHITELIST + GIF
    if (sub === "on") {
      wl.enable = true;
      persist();

      return sendWithGif(
        api,
        event.threadID,
        event.messageID,
        getLang("on"),
        GIF_ON
      );
    }

    // DISABLE WHITELIST + GIF
    if (sub === "off") {
      wl.enable = false;
      persist();

      return sendWithGif(
        api,
        event.threadID,
        event.messageID,
        getLang("off"),
        GIF_OFF
      );
    }

    // TARGET USERS
    const getTargets = () => [
      ...new Set(pickTargets(event, args.slice(1)))
    ];

    // ADD USERS
    const addUsers = async () => {
      const targets = getTargets();

      if (!targets.length) {
        return getLang("noTarget");
      }

      const fresh = targets.filter(
        id => !wl.whiteListIds.includes(id)
      );

      const old = targets.filter(
        id => wl.whiteListIds.includes(id)
      );

      wl.whiteListIds.push(...fresh);

      persist();

      const parts = [];

      if (fresh.length) {
        parts.push(
          getLang(
            "added",
            fresh.length,
            await labelUsers(usersData, fresh)
          )
        );
      }

      if (old.length) {
        parts.push(
          getLang(
            "existed",
            old.length,
            old.map(id => ` ◈ ${id}`).join("\n")
          )
        );
      }

      return parts.join("\n\n");
    };

    // REMOVE USERS
    const removeUsers = async () => {
      const targets = getTargets();

      if (!targets.length) {
        return getLang("noTarget");
      }

      const found = targets.filter(
        id => wl.whiteListIds.includes(id)
      );

      const absent = targets.filter(
        id => !wl.whiteListIds.includes(id)
      );

      const parts = [];

      if (found.length) {
        const names = await labelUsers(usersData, found);

        wl.whiteListIds = wl.whiteListIds.filter(
          id => !found.includes(id)
        );

        parts.push(
          getLang("removed", found.length, names)
        );
      }

      if (absent.length) {
        parts.push(
          getLang(
            "missing",
            absent.length,
            absent.map(id => ` ◈ ${id}`).join("\n")
          )
        );
      }

      persist();

      return parts.join("\n\n");
    };

    // LIST USERS
    const listUsers = async () => {
      const body = wl.whiteListIds.length
        ? await labelUsers(usersData, wl.whiteListIds)
        : getLang("empty");

      return getLang(
        "list",
        wl.whiteListIds.length,
        body
      );
    };

    // COMMAND ALIASES
    const aliasMap = {
      "-a": "add",
      "+": "add",
      "-r": "remove",
      "-": "remove",
      "-l": "list"
    };

    const key = aliasMap[sub] || sub;

    const actions = {
      add: addUsers,
      remove: removeUsers,
      list: listUsers
    };

    if (Object.prototype.hasOwnProperty.call(actions, key)) {
      const result = await actions[key]();
      return message.reply(result);
    }

    // DEFAULT STATUS
    return message.reply(
      getLang(
        "status",
        wl.enable ? "ON ✅" : "OFF ❌"
      )
    );
  }
};
