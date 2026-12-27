// JUICE automod: severe profanity/abuse in a group -> kick.
// Default ON in every group; owner/group admin can turn it OFF per group
// with "-badword off" (and back on with "-badword on").
// Exempt: bot owners, group admins, the bot itself.
const MAIN_OWNER = "61596098282639";

// Severe words/phrases only (Bengali script + Roman Bengali + English).
// Mild/common words are deliberately excluded to avoid false positives
// (e.g. "bal"/"বাল" = hair is NOT listed).
const DEFAULT_WORDS = [
	// Roman Bengali / Hindi abuse
	"tor maire chudi", "tor ma ke chudi", "tor make chudi", "maire chudi",
	"make chudi", "tor bon ke chudi", "bon ke chudi", "chudi", "chudbo",
	"chudbi", "chudir", "chudir pola", "chudir put", "choda", "chodna",
	"maderchod", "madarchod", "madar chod", "bainchod", "banchod",
	"behenchod", "bhenchod", "khankir pola", "khankir chele", "khanki",
	"magi", "magir pola", "randi", "bokachoda", "bokachuda", "balchoda",
	"haramjada", "haramzade", "shuyorer baccha", "shuorer baccha",
	"kuttar baccha", "kuttar bachha", "faltu choda",
	// Bengali script
	"তোর মারে চুদি", "তোর মাকে চুদি", "মারে চুদি", "বোনকে চুদি",
	"চুদি", "চুদবো", "চুদির", "চোদা", "চোদনা", "মাদারচোদ", "বাইনচোদ",
	"খানকি", "খানকির", "মাগি", "মাগির", "রান্ডি", "বোকাচোদা",
	"হারামজাদা", "শুয়োরের বাচ্চা", "কুত্তার বাচ্চা",
	// English
	"fuck", "fucking", "fucker", "motherfucker", "fuck you", "fuck off",
	"son of a bitch", "bitch", "bastard", "asshole", "dickhead",
	"cunt", "whore", "slut"
];

function owners() {
	const list = [];
	try { list.push(...(global.GoatBot.config.adminBot || []).map(String)); } catch (e) {}
	list.push(MAIN_OWNER);
	if (process.env.BOT_EXTRA_OWNER) list.push(String(process.env.BOT_EXTRA_OWNER));
	return list;
}

function normalize(text) {
	return String(text || "")
		.toLowerCase()
		.replace(/[​-‍﻿]/g, "")
		.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e")
		.replace(/4/g, "a").replace(/5/g, "s").replace(/@/g, "a").replace(/\$/g, "s");
}

function tokensOf(text) {
	// Split on anything that is not a letter/number/Bengali mark, then
	// collapse stretched letters ("fuuuck" -> "fuck", "chudiii" -> "chudi").
	return normalize(text)
		.split(/[^\p{L}\p{N}\p{M}]+/u)
		.filter(Boolean)
		.map(t => t.replace(/(.)\1{2,}/g, "$1"));
}

function findBadWord(body, customWords) {
	const tokens = tokensOf(body);
	if (!tokens.length) return null;
	const tokenSet = new Set(tokens);
	const squashed = tokens.join("");
	const words = [...DEFAULT_WORDS, ...(customWords || [])];
	for (const raw of words) {
		const wTokens = tokensOf(raw);
		if (!wTokens.length) continue;
		if (wTokens.length === 1) {
			if (tokenSet.has(wTokens[0])) return raw;
			// letter-by-letter evasion: "c h u d i"
			if (wTokens[0].length >= 4 && squashed === wTokens[0]) return raw;
		} else {
			// phrase as consecutive tokens
			for (let i = 0; i + wTokens.length <= tokens.length; i++) {
				if (wTokens.every((w, j) => tokens[i + j] === w)) return raw;
			}
			// squashed phrase evasion ("tormairechudi"), long phrases only
			const sq = wTokens.join("");
			if (sq.length >= 8 && squashed.includes(sq)) return raw;
		}
	}
	return null;
}

const recentKicks = new Map(); // threadID:senderID -> ts (dedupe bursts)

function withTimeout(promise, ms, fallback) {
	return Promise.race([
		Promise.resolve(promise).catch(() => fallback),
		new Promise(r => setTimeout(() => r(fallback), ms))
	]);
}

module.exports = {
	config: {
		name: "badwords",
		aliases: ["badword"],
		version: "2.0",
		author: "Excited OVI",
		countDown: 3,
		// onChat MUST be 0 or the handler never checks ordinary members.
		role: { onStart: 0, onChat: 0 },
		category: "box chat",
		description: { en: "Automod: severe bad words in group = kick. Default on, owner/admin can turn off per group." },
		guide: { en: "{pn} on | off | status | add <word> | delete <word> | list" }
	},

	onStart: async function ({ message, event, args, threadsData, role }) {
		const sub = (args[0] || "status").toLowerCase();
		const isAdmin = role >= 1;
		if (sub === "on" || sub === "off") {
			if (!isAdmin)
				return message.reply("⚠️ শুধু owner/group admin এইটা on/off করতে পারবে।");
			await threadsData.set(event.threadID, sub === "on", "settings.badWords");
			return message.reply(sub === "on"
				? "🚫✅ Badword automod এই group-এ চালু হয়েছে। খারাপ কথা বললে kick হবে (owner/admin ছাড়া)।"
				: "🚫❌ Badword automod এই group-এ বন্ধ হয়েছে।");
		}
		if (sub === "add" || sub === "delete" || sub === "del") {
			if (!isAdmin)
				return message.reply("⚠️ শুধু owner/group admin word add/delete করতে পারবে।");
			const word = args.slice(1).join(" ").trim().toLowerCase();
			if (!word) return message.reply("⚠️ Word দাও। যেমন: -badword add <word>");
			const words = await threadsData.get(event.threadID, "data.badWords.words", []);
			if (sub === "add") {
				if (!words.includes(word)) words.push(word);
				await threadsData.set(event.threadID, words, "data.badWords.words");
				return message.reply("✅ এই group-এর banned list-এ যোগ হয়েছে।");
			}
			const i = words.indexOf(word);
			if (i > -1) words.splice(i, 1);
			await threadsData.set(event.threadID, words, "data.badWords.words");
			return message.reply(i > -1 ? "✅ List থেকে সরানো হয়েছে।" : "⚠️ এই word list-এ ছিল না।");
		}
		if (sub === "list") {
			const words = await threadsData.get(event.threadID, "data.badWords.words", []);
			return message.reply(`📑 Default badword list চালু আছে (${DEFAULT_WORDS.length}টা word/phrase)।`
				+ (words.length ? `\nএই group-এর extra: ${words.join(", ")}` : ""));
		}
		// status (default)
		const setting = await threadsData.get(event.threadID, "settings.badWords", undefined);
		const on = setting !== false; // default ON unless turned off in this group
		return message.reply(`🚫 Badword automod এই group-এ ${on ? "চালু ✅" : "বন্ধ ❌"}`
			+ `\nখারাপ কথা বললে kick হবে (owner/admin ছাড়া)।`
			+ `\nবন্ধ করতে: -badword off | চালু করতে: -badword on`);
	},

	onChat: async function ({ message, event, api, threadsData, usersData, prefix }) {
		if (!event.body || event.isGroup === false) return;
		const senderID = String(event.senderID || "");
		if (!senderID) return;
		// Never trigger on the toggle command itself.
		const bodyTrim = event.body.trim().toLowerCase();
		const p = (prefix || "-").toLowerCase();
		if (bodyTrim.startsWith(p + "badword")) return;
		// Exempt: bot itself + owners.
		let botID = "";
		try { botID = String(api.getCurrentUserID()); } catch (e) {}
		if (senderID === botID || owners().includes(senderID)) return;

		// Cheap word check first; only touch DB when something matched.
		// Custom per-group words are checked after loading thread data.
		let hit = findBadWord(event.body, []);
		const td = global.db && global.db.allThreadData
			? global.db.allThreadData.find(t => t.threadID === event.threadID) : null;
		if (!hit && !(td && td.data && td.data.badWords && (td.data.badWords.words || []).length))
			return;

		// Per-group toggle: default ON, off only if explicitly turned off here.
		let setting = td && td.settings ? td.settings.badWords : undefined;
		if (setting === undefined)
			setting = await withTimeout(threadsData.get(event.threadID, "settings.badWords", undefined), 4000, undefined);
		if (setting === false) return;

		if (!hit) {
			const custom = (td && td.data && td.data.badWords && td.data.badWords.words)
				|| await withTimeout(threadsData.get(event.threadID, "data.badWords.words", []), 4000, []);
			hit = findBadWord(event.body, custom || []);
			if (!hit) return;
		}

		// Exempt group admins.
		let adminIDs = (td && td.adminIDs) || [];
		if (!adminIDs.length)
			adminIDs = await withTimeout(threadsData.get(event.threadID, "adminIDs", []), 4000, []) || [];
		adminIDs = adminIDs.map(a => String(a?.id ?? a));
		if (adminIDs.includes(senderID)) return;

		// Dedupe bursts from the same member.
		const key = event.threadID + ":" + senderID;
		if (Date.now() - (recentKicks.get(key) || 0) < 30000) return;
		recentKicks.set(key, Date.now());

		try { api.unsendMessage(event.messageID); } catch (e) {}
		const name = await withTimeout(usersData.getName(senderID), 3000, "একজন member");
		const kicked = await new Promise(resolve => {
			let done = false;
			const finish = ok => { if (!done) { done = true; resolve(ok); } };
			try {
				const r = api.removeUserFromGroup(senderID, event.threadID, err => finish(!err));
				if (r && typeof r.then === "function") r.then(() => finish(true)).catch(() => finish(false));
			} catch (e) { finish(false); }
			setTimeout(() => finish(false), 10000);
		});
		if (kicked)
			return message.send(`🚫 ${name}-কে খারাপ কথা বলায় group থেকে kick করা হয়েছে।`);
		return message.send(`⚠️ ${name} খারাপ কথা বলেছে, কিন্তু kick করা গেল না — bot-কে group admin করো।`);
	}
};

// Exported for tests only; the bot loader uses config/onStart/onChat.
module.exports._findBadWord = findBadWord;
module.exports._DEFAULT_WORDS = DEFAULT_WORDS;
