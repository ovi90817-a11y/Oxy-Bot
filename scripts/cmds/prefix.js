const fs = require("fs-extra");
const { utils } = global;

const VIDEO_URL = "https://files.catbox.moe/qto4su.gif";
const OWNER_NAME = "Excited OVI";

// ডাবল মেসেজ আটকানোর জন্য মেমোরি ট্র্যাকার
const processedMessages = new Set();

// VIDEO REPLY
async function replyWithVideo(message, body, callback) {
	try {
		const attachment = await utils.getStreamFromURL(VIDEO_URL);
		return message.reply({ body, attachment }, callback);
	}
	catch (err) {
		console.error("[PREFIX VIDEO ERROR]", err);
		return message.reply(body, callback);
	}
}

// SAFE UNSEND
async function unsendSafe(message, messageID) {
	if (!messageID) return;
	const api = global.GoatBot?.api || global.api;

	try {
		if (typeof message.unsend === "function") {
			await message.unsend(messageID);
		}
		else if (api && typeof api.unsendMessage === "function") {
			await new Promise(resolve => api.unsendMessage(messageID, () => resolve()));
		}
	}
	catch (err) {
		console.error("[PREFIX UNSEND ERROR]", err);
	}
}

module.exports = {
	config: {
		name: "prefix",
		version: "7.6",
		author: "Excited OVI",
		countDown: 3,
		role: 0,
		description: "CHANGE GROUP OR GLOBAL PREFIX",
		category: "config",
		guide: {
			en:
				"{pn} : SHOW PREFIX INFORMATION" +
				"\n{pn} <NEW PREFIX> : CHANGE GROUP PREFIX" +
				"\nEXAMPLE: {pn} /" +
				"\n\n{pn} <NEW PREFIX> -g : CHANGE GLOBAL PREFIX (ADMIN ONLY)" +
				"\nEXAMPLE: {pn} / -g" +
				"\n\n{pn} reset : RESET GROUP PREFIX"
		}
	},

	langs: {
		en: {
			invalid:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     ❌ ɪɴᴠᴀʟɪᴅ ᴘʀᴇꜰɪx\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"⚠️ ᴍᴀxɪᴍᴜᴍ 𝟭𝟬 ᴄʜᴀʀᴀᴄᴛᴇʀꜱ!",

			reset:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     ♻️ ᴘʀᴇꜰɪx ʀᴇꜱᴇᴛ\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"✅ ɢʀᴏᴜᴘ ᴘʀᴇꜰɪx ʀᴇꜱᴇᴛ!\n" +
				"🌐 ᴅᴇꜰᴀᴜʟᴛ: 【 %1 】\n\n" +
				"⚡ ʙʏ Excited OVI",

			onlyAdmin:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     🚫 ᴀᴄᴄᴇꜱꜱ ᴅᴇɴɪᴇᴅ\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"❌ ɢʟᴏʙᴀʟ ᴘʀᴇꜰɪx ɪꜱ ᴀᴅᴍɪɴ ᴏɴʟʏ!",

			confirmGlobal:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     🌐 ɢʟᴏʙᴀʟ ᴘʀᴇꜰɪx\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"⚙️ ɴᴇᴡ: 【 %1 】\n\n" +
				"💙 ʀᴇᴀᴄᴛ ᴛᴏ ᴄᴏɴꜰɪʀᴍ\n" +
				"━━━━━━━━━━━━━━━━━━\n" +
				"⚡ Excited OVI",

			confirmThisThread:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     💬 ɢʀᴏᴜᴘ ᴘʀᴇꜰɪx\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"🔧 ɴᴇᴡ: 【 %1 】\n\n" +
				"💙 ʀᴇᴀᴄᴛ ᴛᴏ ᴄᴏɴꜰɪʀᴍ\n" +
				"━━━━━━━━━━━━━━━━━━\n" +
				"⚡ Excited OVI",

			successGlobal:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     👑 ɢʟᴏʙᴀʟ ᴜᴘᴅᴀᴛᴇᴅ\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"✅ ɴᴇᴡ ᴘʀᴇꜰɪx: 【 %1 】\n" +
				"🌐 ꜱᴛᴀᴛᴜꜱ: ꜱᴜᴄᴄᴇꜱꜱ\n\n" +
				"⚡ ʙʏ Excited OVI",

			successThisThread:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     💎 ɢʀᴏᴜᴘ ᴜᴘᴅᴀᴛᴇᴅ\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"✅ ɴᴇᴡ ᴘʀᴇꜰɪx: 【 %1 】\n" +
				"💬 ꜱᴛᴀᴛᴜꜱ: ꜱᴜᴄᴄᴇꜱꜱ\n\n" +
				"⚡ ʙʏ Excited OVI",

			myPrefix:
				"╭━━━━━━━━━━━━━━━━━━╮\n" +
				"     ✦ ᴘʀᴇꜰɪx ɪɴꜰᴏ ✦\n" +
				"╰━━━━━━━━━━━━━━━━━━╯\n\n" +
				"🤖 ʙᴏᴛ: %3\n" +
				"🌐 ɢʟᴏʙᴀʟ ᴘʀᴇꜰɪx: 【 %1 】\n" +
				"💬 ɢʀᴏᴜᴘ ᴘʀᴇꜰɪx: 【 %2 】\n" +
				"👑 ᴏᴡɴᴇʀ: %4\n\n" +
				"━━━━━━━━━━━━━━━━━━\n" +
				"ᴄʜᴀɴɢᴇ: ᴘʀᴇꜰɪx /\n" +
				"ʀᴇꜱᴇᴛ: ᴘʀᴇꜰɪx ʀᴇꜱᴇᴛ\n" +
				"━━━━━━━━━━━━━━━━━━\n" +
				"⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ %4"
		}
	},

	onStart: async function ({
		message,
		role,
		args,
		commandName,
		event,
		threadsData,
		getLang
	}) {
		if (!args[0]) {
			if (processedMessages.has(event.messageID)) return;
			processedMessages.add(event.messageID);
			setTimeout(() => processedMessages.delete(event.messageID), 5000);

			const botName = global.GoatBot.config.nickNameBot || "𝗝υɪ𝘊𝘌";
			const finalBody = getLang(
				"myPrefix",
				global.GoatBot.config.prefix,
				utils.getPrefix(event.threadID),
				botName,
				OWNER_NAME
			);
			return replyWithVideo(message, finalBody);
		}

		if (args[0].toLowerCase() === "reset") {
			await threadsData.set(event.threadID, null, "data.prefix");
			return replyWithVideo(message, getLang("reset", global.GoatBot.config.prefix));
		}

		const newPrefix = args[0];

		if (!newPrefix.trim() || newPrefix.length > 10) {
			return replyWithVideo(message, getLang("invalid"));
		}

		const setGlobal = args[1] === "-g";

		if (setGlobal && role < 2) {
			return replyWithVideo(message, getLang("onlyAdmin"));
		}

		const formSet = {
			commandName,
			author: event.senderID,
			newPrefix,
			setGlobal,
			threadID: event.threadID
		};

		return replyWithVideo(
			message,
			getLang(setGlobal ? "confirmGlobal" : "confirmThisThread", newPrefix),
			(err, info) => {
				if (err || !info) return;
				formSet.messageID = info.messageID;
				global.GoatBot.onReaction.set(info.messageID, formSet);
			}
		);
	},

	onReaction: async function ({
		message,
		threadsData,
		event,
		Reaction,
		getLang
	}) {
		const { author, newPrefix, setGlobal, messageID, threadID } = Reaction;
		if (event.userID !== author) return;

		global.GoatBot.onReaction.delete(messageID);
		await unsendSafe(message, messageID);

		if (setGlobal) {
			global.GoatBot.config.prefix = newPrefix;
			fs.writeFileSync(
				global.client.dirConfig,
				JSON.stringify(global.GoatBot.config, null, 2)
			);
			return replyWithVideo(message, getLang("successGlobal", newPrefix));
		}

		await threadsData.set(threadID, newPrefix, "data.prefix");
		return replyWithVideo(message, getLang("successThisThread", newPrefix));
	},

	onChat: async function ({
		event,
		message,
		getLang
	}) {
		if (!event.body || event.body.trim().toLowerCase() !== "prefix") return;

		if (processedMessages.has(event.messageID)) return;
		processedMessages.add(event.messageID);
		setTimeout(() => processedMessages.delete(event.messageID), 5000);

		const botName = global.GoatBot.config.nickNameBot || "𝗝υɪ𝘊𝘌";
		const finalBody = getLang(
			"myPrefix",
			global.GoatBot.config.prefix,
			utils.getPrefix(event.threadID),
			botName,
			OWNER_NAME
		);

		return replyWithVideo(message, finalBody);
	}
};
