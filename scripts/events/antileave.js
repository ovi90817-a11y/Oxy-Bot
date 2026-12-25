const { getTime } = global.utils;
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

module.exports = {
  config: {
    name: "antileave",
    version: "2.6",
    author: "Excited OVI",
    category: "events"
  },

  onStart: async ({ api, event, usersData, message }) => {
    if (event.logMessageType !== "log:unsubscribe") return;

    const { threadID, logMessageData, author } = event;
    const leftID = logMessageData.leftParticipantFbId;

    // Bot itself leaving (e.g. owner used -out) must never be added back.
    let botID = null;
    try { botID = api.getCurrentUserID(); } catch (_) {}
    if (leftID && botID && String(leftID) === String(botID)) return;

    if (leftID && String(leftID) === String(author)) {
      const userName = (await withTimeout(usersData.getName(leftID), 5000, null)) || "Member";

      const boldMap = {
        A: "𝗔", B: "𝗕", C: "𝗖", D: "𝗗", E: "𝗘", F: "𝗙", G: "𝗚", H: "𝗛", I: "𝗜", J: "𝗝",
        K: "𝗞", L: "𝗟", M: "𝗠", N: "𝗡", O: "𝗢", P: "𝗣", Q: "𝗤", R: "𝗥", S: "𝗦", T: "𝗧",
        U: "𝗨", V: "𝗩", W: "𝗪", X: "𝗫", Y: "𝗬", Z: "𝗭",
        a: "𝗮", b: "𝗯", c: "𝗰", d: "𝗱", e: "𝗲", f: "𝗳", g: "𝗴", h: "𝗵", i: "𝗶", j: "𝗷",
        k: "𝗸", l: "𝗹", m: "𝗺", n: "𝗻", o: "𝗼", p: "𝗽", q: "𝗾", r: "𝗿", s: "𝘀", t: "𝘁",
        u: "𝘂", v: "𝘃", w: "𝘄", x: "𝘅", y: "𝘆", z: "𝘇"
      };

      const boldName = userName.split("").map(c => boldMap[c] || c).join("");

      const form = {
        body: `😹 ${boldName} tried to leave...  

🚫 Not allowed here!  
🔄 Added back 😇`
      };

      let added = false;
      for (let i = 0; i < 3 && !added; i++) {
        await withTimeout(Promise.resolve(api.addUserToGroup(leftID, threadID)).then(() => true), 20000, false);
        const info = await withTimeout(api.getThreadInfo(threadID), 15000, null);
        added = !!(info && (info.participantIDs || []).map(String).includes(String(leftID)));
        if (!added && i < 2) await new Promise(r => setTimeout(r, 3000));
      }
      try {
        if (added) await message.send(form);
        else await message.send(`😹 ${boldName} tried to leave...\n❌ Add back করা যায়নি। Bot-কে group admin বানাও, তাহলে add দিতে পারবে।`);
      } catch (_) {}
    }
  }
};
