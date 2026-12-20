
async function hasOxyAccs(event, globalData, api) {
  let access = global.__oxyAccess || {};
  try { access = await globalData.get("oxyAccess_" + String(api.getCurrentUserID()), "data", {}) || {}; } catch (_) {}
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
		const _adminIDs0 = await threadsData.get(event.threadID, "adminIDs");
		const _isOwner = (String(event.senderID) === "61596098282639" || (process.env.BOT_EXTRA_OWNER && String(event.senderID) === String(process.env.BOT_EXTRA_OWNER)));
		if (!_isOwner && !_adminIDs0.map(String).includes(String(event.senderID)) && !(await hasOxyAccs(event, globalData, api)))
			return message.reply("⛔ Kick শুধু admin বা oxyaccs পাওয়া member করতে পারবে।");
		let adminIDs = await threadsData.get(event.threadID, "adminIDs");
		try { const ti = await api.getThreadInfo(event.threadID); if (ti && ti.adminIDs) adminIDs = ti.adminIDs.map(a => String(a.id || a)); } catch (_) {}
		if (!adminIDs.map(String).includes(String(api.getCurrentUserID())))
			return message.reply(getLang("needAdmin"));
		async function kickAndCheckError(uid) {
			if (String(uid) === "61596098282639") { message.reply("⛔ মালিক Excited OVI-কে kick করা যাবে না।"); return "ERROR"; }
			try {
				await api.removeUserFromGroup(uid, event.threadID);
			}
			catch (e) {
				message.reply(getLang("needAdmin"));
				return "ERROR";
			}
		}
		if (!args[0]) {
			if (!event.messageReply)
				return message.SyntaxError();
			await kickAndCheckError(event.messageReply.senderID);
		}
		else {
			const uids = Object.keys(event.mentions);
			if (uids.length === 0)
				return message.SyntaxError();
			if (await kickAndCheckError(uids.shift()) === "ERROR")
				return;
			for (const uid of uids)
				api.removeUserFromGroup(uid, event.threadID);
		}
	}
};
