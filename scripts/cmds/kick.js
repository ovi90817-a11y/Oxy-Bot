
function withTimeout(promise, ms, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
  ]).finally(() => clearTimeout(timer));
}

async function hasOxyAccs(event, globalData, api) {
  let access = global.__oxyAccess || {};
  access = await withTimeout(globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}), 5000, access) || {};
  return (access[String(event.threadID)] || []).map(String).includes(String(event.senderID));
}

module.exports = {
	config: {
		name: "kick",
		version: "1.5",
		author: "Excited OVI",
		countDown: 5,
		role: 0,
		description: {
			vi: "Kick thành viên khỏi box chat",
			en: "Kick member out of chat box"
		},
		category: "owner",
		guide: {
			vi: "   {pn} @tags: dùng để kick những người được tag",
			en: "   {pn} @tags: use to kick members who are tagged"
		}
	},

	langs: {
		vi: {
			needAdmin: "Vui lòng thêm quản trị viên cho bot trước khi sử dụng tính năng này"
		},
		en: {
			needAdmin: "Please add admin for bot before using this feature"
		},
		tl: {
			needAdmin: "Mangyaring magdagdag ng admin para sa bot bago gamitin ang feature na ito"
		},
		hi: {
			needAdmin: "Is feature ka upyog karne se pehle bot ke liye admin add karein"
		},
		ar: {
			needAdmin: "الرجاء إضافة مسؤول للبوت قبل استخدام هذه الميزة"
		},
		bn: {
			needAdmin: "এই ফিচার ব্যবহার করার আগে bot এ admin যোগ করুন"
		}
	},

	onStart: async function ({ message, event, args, threadsData, api, getLang, globalData }) {
		const _isOwner = (String(event.senderID) === "61596098282639" || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)));
		// Fresh admin list (cached DB copy can be stale / null, which used
		// to crash here with ".map of null" and silently do nothing).
		let adminIDs = [];
		const ti = await withTimeout(api.getThreadInfo(event.threadID), 15000, null);
		if (ti && ti.adminIDs) adminIDs = ti.adminIDs.map(a => String(a?.id ?? a));
		else {
			const cached = await withTimeout(threadsData.get(event.threadID, "adminIDs"), 5000, []);
			adminIDs = (cached || []).map(a => String(a?.id ?? a));
		}
		if (!_isOwner && !adminIDs.includes(String(event.senderID)) && !(await hasOxyAccs(event, globalData, api)))
			return message.reply("⛔ Kick শুধু admin বা oxyaccs পাওয়া member করতে পারবে।");
		if (!adminIDs.includes(String(api.getCurrentUserID())))
			return message.reply(getLang("needAdmin"));
		async function kickAndCheckError(uid) {
			if (String(uid) === "61596098282639"
				|| (process.env.BOT_EXTRA_OWNER && String(uid) === String(process.env.BOT_EXTRA_OWNER))
				|| String(uid) === String(api.getCurrentUserID())) {
				try { await message.reply("⛔ মালিক Excited OVI-কে kick করা যাবে না।"); } catch (_) {}
				return "ERROR";
			}
			const ok = await withTimeout(
				Promise.resolve(api.removeUserFromGroup(uid, event.threadID)).then(() => true),
				15000, false);
			if (ok !== true) {
				try { await message.reply(getLang("needAdmin")); } catch (_) {}
				return "ERROR";
			}
		}
		if (!args[0]) {
			if (!event.messageReply?.senderID)
				return message.SyntaxError();
			await kickAndCheckError(event.messageReply.senderID);
		}
		else {
			const uids = Object.keys(event.mentions || {});
			if (uids.length === 0)
				return message.SyntaxError();
			for (const uid of uids) {
				if (await kickAndCheckError(uid) === "ERROR")
					return;
				await new Promise(r => setTimeout(r, 1000));
			}
		}
	}
};
