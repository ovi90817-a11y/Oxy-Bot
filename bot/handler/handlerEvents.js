const fs = require("fs-extra");
const path = require("path");
const personalAccess = require("./personalAccess");
const nullAndUndefined = [undefined, null];
// Timeout-bounded call: a hung DB/thread-info lookup must never block
// command dispatch forever (e.g. owner's -start after -stop).
function callTimeout(fn, ms, fallback) {
	let timer;
	return Promise.race([
		Promise.resolve().then(fn).catch(() => fallback),
		new Promise(res => { timer = setTimeout(() => res(fallback), ms); })
	]).finally(() => clearTimeout(timer));
}
// const { config } = global.GoatBot;
// const { utils } = global;

function getType(obj) {
	return Object.prototype.toString.call(obj).slice(8, -1);
}

function getRole(threadData, senderID) {
	// IDs arrive as strings from MQTT but as numbers from some DB/API
	// paths; a strict includes() then silently demoted owners/admins.
	const adminBot = (global.GoatBot.config.adminBot || []).map(String);
	// Full owners must get role 2 even when config.adminBot lists only
	// the main owner; otherwise extra-owner role-2 commands (e.g. -out)
	// are silently denied while the adminonly gate lets them through.
	adminBot.push("61596098282639");
	if (process.env.BOT_EXTRA_OWNER) adminBot.push(String(process.env.BOT_EXTRA_OWNER));
	if (!senderID)
		return 0;
	const adminBox = (threadData ? threadData.adminIDs || [] : []).map(a => String(a?.id ?? a));
	return adminBot.includes(String(senderID)) ? 2 : adminBox.includes(String(senderID)) ? 1 : 0;
}

function getText(type, reason, time, targetID, lang) {
	const utils = global.utils;
	if (type == "userBanned")
		return utils.getText({ lang, head: "handlerEvents" }, "userBanned", reason, time, targetID);
	else if (type == "threadBanned")
		return utils.getText({ lang, head: "handlerEvents" }, "threadBanned", reason, time, targetID);
	else if (type == "onlyAdminBox")
		return utils.getText({ lang, head: "handlerEvents" }, "onlyAdminBox");
	else if (type == "onlyAdminBot")
		return utils.getText({ lang, head: "handlerEvents" }, "onlyAdminBot");
}

function replaceShortcutInLang(text, prefix, commandName) {
	return text
		.replace(/\{(?:p|prefix)\}/g, prefix)
		.replace(/\{(?:n|name)\}/g, commandName)
		.replace(/\{pn\}/g, `${prefix}${commandName}`);
}

function getRoleConfig(utils, command, isGroup, threadData, commandName) {
	let roleConfig;
	if (utils.isNumber(command.config.role)) {
		roleConfig = {
			onStart: command.config.role
		};
	}
	else if (typeof command.config.role == "object" && !Array.isArray(command.config.role)) {
		// Clone: assigning the shared config object let one group's
		// setRole override leak into every other group.
		roleConfig = { ...command.config.role };
		if (!roleConfig.onStart)
			roleConfig.onStart = 0;
	}
	else {
		roleConfig = {
			onStart: 0
		};
	}

	if (isGroup)
		roleConfig.onStart = threadData.data.setRole?.[commandName] ?? roleConfig.onStart;

	for (const key of ["onChat", "onStart", "onReaction", "onReply"]) {
		if (roleConfig[key] == undefined)
			roleConfig[key] = roleConfig.onStart;
	}

	return roleConfig;
	// {
	// 	onChat,
	// 	onStart,
	// 	onReaction,
	// 	onReply
	// }
}

function isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, lang, hasPersonalAccess = false) {
	const config = global.GoatBot.config;
	const { adminBot, hideNotiMessage } = config;

	// check if user banned
	const infoBannedUser = userData.banned;
	if (infoBannedUser.status == true) {
		const { reason, date } = infoBannedUser;
		if (hideNotiMessage.userBanned == false)
			message.reply(getText("userBanned", reason, date, senderID, lang));
		return true;
	}

	// check if only admin bot
	// Owners (user + extra owner) and group admins always bypass: the old
	// gate only exempted config.adminBot, so with adminOnly ON a group
	// admin could not even run -adminonly off to turn it back off, and
	// everyone else just saw the bot ignore them ("bot off").
	// -adminonly/-start/-stop always pass the gate for the same reason;
	// their own role/owner checks still apply inside the command.
	const _senderStr = String(senderID || "");
	const _isBotOwner = (adminBot || []).map(String).includes(_senderStr)
		|| _senderStr === "61596098282639"
		|| (process.env.BOT_EXTRA_OWNER && _senderStr === String(process.env.BOT_EXTRA_OWNER));
	const _isGroupAdmin = (threadData.adminIDs || [])
		.map(a => String(a?.id ?? a)).includes(_senderStr);
	const _alwaysAllow = ["adminonly", "start", "stop"].includes(commandName);
	if (
		config.adminOnly?.enable == true
		&& !hasPersonalAccess
		&& !_isBotOwner
		&& !_isGroupAdmin
		&& !_alwaysAllow
		&& !(config.adminOnly.ignoreCommand || []).includes(commandName)
	) {
		// Log-only: silent blocks looked exactly like "bot off" in logs.
		try { global.utils.log.info("ADMINONLY", `blocked -${commandName} from ${senderID} in ${threadID}`); } catch (_) {}
		if (hideNotiMessage.adminOnly == false)
			message.reply(getText("onlyAdminBot", null, null, null, lang));
		return true;
	}

	// ==========    Check Thread    ========== //
	if (isGroup == true) {
		if (
			threadData.data.onlyAdminBox === true
			&& !_isBotOwner
			&& !_alwaysAllow
			&& !(threadData.adminIDs || []).map(a => String(a?.id ?? a)).includes(_senderStr)
			&& !(threadData.data.ignoreCommanToOnlyAdminBox || []).includes(commandName)
		) {
			// check if only admin box
			if (!threadData.data.hideNotiMessageOnlyAdminBox)
				message.reply(getText("onlyAdminBox", null, null, null, lang));
			return true;
		}

		// check if thread banned
		const infoBannedThread = threadData.banned;
		if (infoBannedThread.status == true) {
			const { reason, date } = infoBannedThread;
			if (hideNotiMessage.threadBanned == false)
				message.reply(getText("threadBanned", reason, date, threadID, lang));
			return true;
		}
	}
	return false;
}


function createGetText2(langCode, pathCustomLang, prefix, command) {
	const commandType = command.config.countDown ? "command" : "command event";
	const commandName = command.config.name;
	let customLang = {};
	let getText2 = () => { };
	if (fs.existsSync(pathCustomLang))
		customLang = require(pathCustomLang)[commandName]?.text || {};
	if (command.langs || customLang || {}) {
		getText2 = function (key, ...args) {
			let lang = command.langs?.[langCode]?.[key] || customLang[key] || "";
			lang = replaceShortcutInLang(lang, prefix, commandName);
			for (let i = args.length - 1; i >= 0; i--)
				lang = lang.replace(new RegExp(`%${i + 1}`, "g"), args[i]);
			return lang || `❌ Can't find text on language "${langCode}" for ${commandType} "${commandName}" with key "${key}"`;
		};
	}
	return getText2;
}

module.exports = function (api, threadModel, userModel, dashBoardModel, globalModel, usersData, threadsData, dashBoardData, globalData) {
	return async function (event, message) {

		const { utils, client, GoatBot } = global;
		const { getPrefix, removeHomeDir, log, getTime } = utils;
		const { config, configCommands: { envGlobal, envCommands, envEvents } } = GoatBot;
		const { autoRefreshThreadInfoFirstTime } = config.database;
		let { hideNotiMessage = {} } = config;

		const { body, messageID, threadID, isGroup } = event;

		// Check if has threadID
		if (!threadID)
			return;

		const senderID = event.userID || event.senderID || event.author;

		let threadData = global.db.allThreadData.find(t => t.threadID == threadID);
		let userData = global.db.allUserData.find(u => u.userID == senderID);

		if (!userData && !isNaN(senderID))
			userData = await callTimeout(() => usersData.create(senderID), 5000, null);

		// E2EE threads aren't queryable via getThreadInfo/Graph API — that's
		// what was hanging command processing forever. Skip DB thread
		// creation for them and use safe defaults instead (same pattern as
		// ST-BOT's working E2EE implementation).
		if (event.isE2EE) {
			if (!threadData)
				threadData = { settings: {}, data: {}, adminIDs: [], members: [], banned: { status: false } };
			if (!userData)
				userData = { userID: senderID, name: "", exp: 0, money: 0, banned: { status: false }, settings: {}, data: {} };
		}
		else {
			if (!threadData && !isNaN(threadID)) {
				if (global.temp.createThreadDataError.includes(threadID))
					return;
				threadData = await callTimeout(() => threadsData.create(threadID), 5000, null);
				global.db.receivedTheFirstMessage[threadID] = true;
			}
			else if (threadData) {
				if (
					autoRefreshThreadInfoFirstTime === true
					&& !global.db.receivedTheFirstMessage[threadID]
				) {
					global.db.receivedTheFirstMessage[threadID] = true;
					await callTimeout(() => threadsData.refreshInfo(threadID), 5000, null);
				}
			}
			// Safe defaults if creation timed out/failed, so dispatch
			// (especially owner's -start) still goes through.
			if (!threadData)
				threadData = { settings: {}, data: {}, adminIDs: [], members: [], banned: { status: false } };
			if (!userData)
				userData = { userID: senderID, name: "", exp: 0, money: 0, banned: { status: false }, settings: {}, data: {} };
		}

		// DB rows created by older versions may miss nested objects;
		// normalize so one bad row cannot crash dispatch for the thread.
		threadData.settings = threadData.settings || {};
		threadData.data = threadData.data || {};
		threadData.adminIDs = threadData.adminIDs || [];
		threadData.banned = threadData.banned || { status: false };
		userData.data = userData.data || {};
		userData.settings = userData.settings || {};
		userData.banned = userData.banned || { status: false };
		if (typeof threadData.settings.hideNotiMessage == "object")
			hideNotiMessage = threadData.settings.hideNotiMessage;

		// Mark the incoming message as read/seen before the bot replies —
		// a real client always does this, and a bot account that only ever
		// sends outbound messages and never sends read receipts is an easy
		// behavioral signal for automation detection. Fire-and-forget so it
		// never adds latency to the actual reply; skipped for E2EE threads
		// since markAsRead isn't meaningful there. Respects the existing
		// `autoseen` on/off toggle (scripts/cmds/autoseen.js).
		// Throttled: this fired an HTTP request for EVERY event (reactions,
		// joins, edits...) in busy groups, feeding Facebook rate limits /
		// the send circuit breaker. Read receipt at most once per thread
		// per minute, and only for actual messages.
		if (!event.isE2EE && (event.type === "message" || event.type === "message_reply") && typeof api.markAsRead === "function") {
			try {
				const _seenAt = (global.__juiceMarkReadAt ??= new Map());
				const _nowSeen = Date.now();
				if (_nowSeen - (_seenAt.get(String(threadID)) || 0) > 60000) {
					_seenAt.set(String(threadID), _nowSeen);
					if (_seenAt.size > 500) _seenAt.clear();
					const autoseenPath = path.join(__dirname, "..", "..", "scripts/cmds/cache/autoseen.json");
					const autoseenOn = !fs.existsSync(autoseenPath) || (fs.readJsonSync(autoseenPath, { throws: false }) || { status: true }).status !== false;
					if (autoseenOn) {
						Promise.resolve(api.markAsRead(threadID)).catch(() => {});
					}
				}
			} catch { }
		}

		// Same idea as markAsRead above, but for the "delivered" receipt —
		// a real client sends both automatically. Also fire-and-forget,
		// also invisible/instant, no user-facing delay either way.
		if (!event.isE2EE && (event.type === "message" || event.type === "message_reply") && threadID && event.messageID && typeof api.markAsDelivered === "function") {
			try {
				Promise.resolve(api.markAsDelivered(threadID, event.messageID)).catch(() => {});
			} catch { }
		}

		// Typing indicator for plain chat is intentionally not shown here —
		// only commands get a typing indicator, driven by fca's humanizer
		// middleware for the exact reaction-delay window before this
		// handler even runs. Showing typing on every ordinary message
		// (like two friends chatting) doesn't read as natural.

		const prefix = event.isE2EE ? config.prefix : getPrefix(threadID);
		const role = getRole(threadData, senderID);
		const parameters = {
			api, usersData, threadsData, message, event,
			userModel, threadModel, prefix, dashBoardModel,
			globalModel, dashBoardData, globalData, envCommands,
			envEvents, envGlobal, role,
			removeCommandNameFromBody: function removeCommandNameFromBody(body_, prefix_, commandName_) {
				if ([body_, prefix_, commandName_].every(x => nullAndUndefined.includes(x)))
					throw new Error("Please provide body, prefix and commandName to use this function, this function without parameters only support for onStart");
				for (let i = 0; i < arguments.length; i++)
					if (typeof arguments[i] != "string")
						throw new Error(`The parameter "${i + 1}" must be a string, but got "${getType(arguments[i])}"`);

				return body_.replace(new RegExp(`^${prefix_}(\\s+|)${commandName_}`, "i"), "").trim();
			}
		};
		const langCode = threadData.data.lang || config.language || "en";

		function createMessageSyntaxError(commandName) {
			message.SyntaxError = async function () {
				return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "commandSyntaxError", prefix, commandName));
			};
		}

		/*
			+-----------------------------------------------+
			|							 WHEN CALL COMMAND								|
			+-----------------------------------------------+
		*/
		let isUserCallCommand = false;
		async function onStart() {
			// —————————————— CHECK USE BOT —————————————— //
			if (!body) return;

			// ══════════ NO PREFIX SYSTEM ══════════
			const noPrefixEnable = global.GoatBot.config.noPrefix?.enable === true;
			const isAdminBot = (global.GoatBot.config.adminBot || []).includes(senderID);

			let usedPrefix = prefix;
			let bodyToParse = body;

			if (body.startsWith(prefix)) {
				bodyToParse = body;
				usedPrefix = prefix;
			} else if (noPrefixEnable && isAdminBot) {
				const possibleCmd = body.trim().split(/ +/)[0].toLowerCase();
				const cmdExists = GoatBot.commands.has(possibleCmd) || GoatBot.commands.has(GoatBot.aliases.get(possibleCmd));
				if (!cmdExists) return;
				usedPrefix = "";
				bodyToParse = body;
			} else {
				return;
			}
			// ═════════════════════════════════════

			const dateNow = Date.now();
			const args = bodyToParse.slice(usedPrefix.length).trim().split(/ +/);
			// ————————————  CHECK HAS COMMAND ——————————— //
			let commandName = args.shift().toLowerCase();
			let command = GoatBot.commands.get(commandName) || GoatBot.commands.get(GoatBot.aliases.get(commandName));
			// ———————— CHECK ALIASES SET BY GROUP ———————— //
			const aliasesData = threadData.data.aliases || {};
			for (const cmdName in aliasesData) {
				if (aliasesData[cmdName].includes(commandName)) {
					command = GoatBot.commands.get(cmdName);
					break;
				}
			}
			// ————————————— SET COMMAND NAME ————————————— //
			const invokedCommandName = commandName;
			if (command)
				commandName = command.config.name;
			// Personal-command grant (-allow): one member, one command,
			// every group. Checked only when role alone would deny it.
			let hasPersonalAccess = false;
			if (command && role < 2 && personalAccess.isPersonalCommand(command)) {
				let _botID = "default";
				try { _botID = String(api.getCurrentUserID()); } catch (_) {}
				const _grants = await callTimeout(() => personalAccess.loadAccess(globalData, _botID), 5000, {});
				hasPersonalAccess = personalAccess.hasAccess(_grants, senderID, invokedCommandName, commandName);
				if (hasPersonalAccess) event.__personalAccessGranted = invokedCommandName;
			}
			// ——————— FUNCTION REMOVE COMMAND NAME ———————— //
			function removeCommandNameFromBody(body_, prefix_, commandName_) {
				if (arguments.length) {
					if (typeof body_ != "string")
						throw new Error(`The first argument (body) must be a string, but got "${getType(body_)}"`);
					if (typeof prefix_ != "string")
						throw new Error(`The second argument (prefix) must be a string, but got "${getType(prefix_)}"`);
					if (typeof commandName_ != "string")
						throw new Error(`The third argument (commandName) must be a string, but got "${getType(commandName_)}"`);

					return body_.replace(new RegExp(`^${prefix_}(\\s+|)${commandName_}`, "i"), "").trim();
				}
				else {
					return body.replace(new RegExp(`^${usedPrefix}(\\s+|)${commandName}`, "i"), "").trim();
				}
			}
			// —————  CHECK BANNED OR ONLY ADMIN BOX  ————— //
			if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode, hasPersonalAccess))
				return;
				if (!command) {
				if (!hideNotiMessage.commandNotFound && (!commandName || commandName.trim() === ""))
					return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "prefixOnly", prefix));
				if (!hideNotiMessage.commandNotFound && commandName) {
					const input = commandName.toLowerCase();
					const allCommands = Array.from(GoatBot.commands.keys());
					function levenDist(a, b) {
						const m = a.length, n = b.length;
						const dp = Array.from({length: m+1}, (_, i) => Array.from({length: n+1}, (_, j) => i||j));
						for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
							dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
						return dp[m][n];
					}
					const scored = allCommands.map(cmd => {
						const c = cmd.toLowerCase();
						const substringBonus = input.includes(c) || c.includes(input) ? -100 : 0;
						return { cmd, score: levenDist(input, c) + substringBonus };
					});
					scored.sort((a, b) => a.score - b.score);
					const bestScore = scored[0].score;
					const top = scored.filter(s => s.score <= bestScore + 1).slice(0, 3).map(s => `› ${prefix}${s.cmd}`);
					return await message.reply(
						utils.getText({ lang: langCode, head: "handlerEvents" }, "commandNotFoundSuggestion", top.join("\n"), prefix)
					);
				} else return true;
			}
			// ————————————— CHECK PERMISSION ———————————— //
			const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
			const needRole = roleConfig.onStart;

			if (needRole > role && !hasPersonalAccess) {
				if (!hideNotiMessage.needRoleToUseCmd) {
					if (needRole == 1)
						return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdmin", commandName));
					else if (needRole == 2)
						return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2", commandName));
				}
				else {
					return true;
				}
			}
			// ———————————————— countDown ———————————————— //
			if (!client.countDown[commandName])
				client.countDown[commandName] = {};
			const timestamps = client.countDown[commandName];
			let getCoolDown = command.config.countDown;
			if (!getCoolDown && getCoolDown != 0 || isNaN(getCoolDown))
				getCoolDown = 1;
			const cooldownCommand = getCoolDown * 1000;
			if (timestamps[senderID]) {
				const expirationTime = timestamps[senderID] + cooldownCommand;
				if (dateNow < expirationTime)
					return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "waitingForCommand", ((expirationTime - dateNow) / 1000).toString().slice(0, 3)));
			}
			// ——————————————— RUN COMMAND ——————————————— //
			const time = getTime("DD/MM/YYYY HH:mm:ss");
			isUserCallCommand = true;
			try {
				// analytics command call
				// Analytics used to do a DB get+set on EVERY command,
				// racing concurrent commands and loading the DB on the
				// reply path. Accumulate in memory, flush at most 1/min.
				(global.__juiceAnalyticsPending ??= {})[commandName] =
					(global.__juiceAnalyticsPending[commandName] || 0) + 1;
				if (Date.now() - (global.__juiceAnalyticsFlushAt || 0) > 60000) {
					global.__juiceAnalyticsFlushAt = Date.now();
					const _pending = global.__juiceAnalyticsPending;
					global.__juiceAnalyticsPending = {};
					(async () => {
						const analytics = await callTimeout(() => globalData.get("analytics", "data", {}), 5000, null);
						if (!analytics || typeof analytics !== "object") return;
						for (const [k, v] of Object.entries(_pending))
							analytics[k] = (analytics[k] || 0) + v;
						await callTimeout(() => globalData.set("analytics", analytics, "data"), 8000, null);
					})().catch(() => {});
				}

				createMessageSyntaxError(commandName);
				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
				// Log BEFORE running: a command that hangs inside onStart
				// (e.g. a send that never resolves) otherwise leaves no
				// CALL COMMAND line and looks silently dropped in logs.
				log.info("CALL COMMAND", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`);
				timestamps[senderID] = dateNow;
				await command.onStart({
					...parameters,
					args,
					commandName,
					getLang: getText2,
					removeCommandNameFromBody
				});
			}
			catch (err) {
				log.err("CALL COMMAND", `An error occurred when calling the command ${commandName}`, err);
				return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
			}
		}


		/*
		 +------------------------------------------------+
		 |                    ON CHAT                     |
		 +------------------------------------------------+
		*/
		async function onChat() {
			const allOnChat = GoatBot.onChat || [];
			const args = body ? body.split(/ +/) : [];
			for (const key of allOnChat) {
				const command = GoatBot.commands.get(key);
				if (!command)
					continue;
				const commandName = command.config.name;

				// —————————————— CHECK PERMISSION —————————————— //
				const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
				const needRole = roleConfig.onChat;
				if (needRole > role) {
					// Granted member saying "@member welcome" (welcomecard onChat)
					let _grantedChat = false;
					if (commandName === "welcomecard" && /welcome|ওয়েলকাম/i.test(body || "") && event.mentions && Object.keys(event.mentions).length) {
						let _botID = "default";
						try { _botID = String(api.getCurrentUserID()); } catch (_) {}
						const _grants = await callTimeout(() => personalAccess.loadAccess(globalData, _botID), 5000, {});
						_grantedChat = personalAccess.hasAccess(_grants, senderID, "welcome", "welcomecard");
						if (_grantedChat) event.__personalAccessGranted = "welcome";
					}
					if (!_grantedChat)
						continue;
				}

				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				if (typeof command.onChat != "function") {
					// A single broken command must not abort the whole onChat
					// chain for every message.
					if (!global.GoatBot._onChatBrokenLogged) global.GoatBot._onChatBrokenLogged = new Set();
					if (!global.GoatBot._onChatBrokenLogged.has(commandName)) {
						global.GoatBot._onChatBrokenLogged.add(commandName);
						log.err("ON CHAT", `command "${commandName}" registered onChat but exports no onChat function — skipping`);
					}
					continue;
				}

				if (getType(command.onChat) == "Function") {
					const defaultOnChat = command.onChat;
					// convert to AsyncFunction
					command.onChat = async function () {
						return defaultOnChat(...arguments);
					};
				}

				command.onChat({
					...parameters,
					isUserCallCommand,
					args,
					commandName,
					getLang: getText2
				})
					.then(async (handler) => {
						if (typeof handler == "function") {
							if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
								return;
							try {
								await handler();
								log.info("onChat", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`);
							}
							catch (err) {
								await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred2", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
							}
						}
					})
					.catch(err => {
						log.err("onChat", `An error occurred when calling the command onChat ${commandName}`, err);
					});
			}
		}


		/*
		 +------------------------------------------------+
		 |                   ON ANY EVENT                 |
		 +------------------------------------------------+
		*/
		async function onAnyEvent() {
			const allOnAnyEvent = GoatBot.onAnyEvent || [];
			let args = [];
			if (typeof event.body == "string" && event.body.startsWith(prefix))
				args = event.body.split(/ +/);

			for (const key of allOnAnyEvent) {
				if (typeof key !== "string")
					continue;
				const command = GoatBot.commands.get(key);
				if (!command)
					continue;
				const commandName = command.config.name;
				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/events/${langCode}.js`, prefix, command);

				if (typeof command.onAnyEvent != "function") continue;
				if (getType(command.onAnyEvent) == "Function") {
					const defaultOnAnyEvent = command.onAnyEvent;
					// convert to AsyncFunction
					command.onAnyEvent = async function () {
						return defaultOnAnyEvent(...arguments);
					};
				}

				command.onAnyEvent({
					...parameters,
					args,
					commandName,
					getLang: getText2
				})
					.then(async (handler) => {
						if (typeof handler == "function") {
							try {
								await handler();
								log.info("onAnyEvent", `${commandName} | ${senderID} | ${userData.name} | ${threadID}`);
							}
							catch (err) {
								message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred7", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
								log.err("onAnyEvent", `An error occurred when calling the command onAnyEvent ${commandName}`, err);
							}
						}
					})
					.catch(err => {
						log.err("onAnyEvent", `An error occurred when calling the command onAnyEvent ${commandName}`, err);
					});
			}
		}

		/*
		 +------------------------------------------------+
		 |                  ON FIRST CHAT                 |
		 +------------------------------------------------+
		*/
		async function onFirstChat() {
			const allOnFirstChat = GoatBot.onFirstChat || [];
			const args = body ? body.split(/ +/) : [];

			for (const itemOnFirstChat of allOnFirstChat) {
				const { commandName, threadIDsChattedFirstTime } = itemOnFirstChat;
				if (threadIDsChattedFirstTime.includes(threadID))
					continue;
				const command = GoatBot.commands.get(commandName);
				if (!command)
					continue;

				itemOnFirstChat.threadIDsChattedFirstTime.push(threadID);
				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				if (typeof command.onFirstChat != "function") continue;
				if (getType(command.onFirstChat) == "Function") {
					const defaultOnFirstChat = command.onFirstChat;
					// convert to AsyncFunction
					command.onFirstChat = async function () {
						return defaultOnFirstChat(...arguments);
					};
				}

				command.onFirstChat({
					...parameters,
					isUserCallCommand,
					args,
					commandName,
					getLang: getText2
				})
					.then(async (handler) => {
						if (typeof handler == "function") {
							if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
								return;
							try {
								await handler();
								log.info("onFirstChat", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`);
							}
							catch (err) {
								await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred2", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
							}
						}
					})
					.catch(err => {
						log.err("onFirstChat", `An error occurred when calling the command onFirstChat ${commandName}`, err);
					});
			}
		}


		/* 
		 +------------------------------------------------+
		 |                    ON REPLY                    |
		 +------------------------------------------------+
		*/
		async function onReply() {
			if (!event.messageReply)
				return;
			const { onReply } = GoatBot;
			const Reply = onReply.get(event.messageReply.messageID);
			if (!Reply)
				return;
			Reply.delete = () => onReply.delete(messageID);
			const commandName = Reply.commandName;
			if (!commandName) {
				message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommandName"));
				return log.err("onReply", `Can't find command name to execute this reply!`, Reply);
			}
			const command = GoatBot.commands.get(commandName);
			if (!command) {
				message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommand", commandName));
				return log.err("onReply", `Command "${commandName}" not found`, Reply);
			}

			// —————————————— CHECK PERMISSION —————————————— //
			const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
			const needRole = roleConfig.onReply;
			if (needRole > role) {
				if (!hideNotiMessage.needRoleToUseCmdOnReply) {
					if (needRole == 1)
						return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminToUseOnReply", commandName));
					else if (needRole == 2)
						return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2ToUseOnReply", commandName));
				}
				else {
					return true;
				}
			}

			const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
			const time = getTime("DD/MM/YYYY HH:mm:ss");
			try {
				if (!command)
					throw new Error(`Cannot find command with commandName: ${commandName}`);
				const args = body ? body.split(/ +/) : [];
				createMessageSyntaxError(commandName);
				if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
					return;
				await command.onReply({
					...parameters,
					Reply,
					args,
					commandName,
					getLang: getText2
				});
				log.info("onReply", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`);
			}
			catch (err) {
				log.err("onReply", `An error occurred when calling the command onReply ${commandName}`, err);
				await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred3", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
			}
		}


		/*
		 +------------------------------------------------+
		 |                   ON REACTION                  |
		 +------------------------------------------------+
		*/
		async function onReaction() {
			const { onReaction } = GoatBot;
			const Reaction = onReaction.get(messageID);
			if (!Reaction)
				return;
			Reaction.delete = () => onReaction.delete(messageID);
			const commandName = Reaction.commandName;
			if (!commandName) {
				message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommandName"));
				return log.err("onReaction", `Can't find command name to execute this reaction!`, Reaction);
			}
			const command = GoatBot.commands.get(commandName);
			if (!command) {
				message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommand", commandName));
				return log.err("onReaction", `Command "${commandName}" not found`, Reaction);
			}

			// —————————————— CHECK PERMISSION —————————————— //
			const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
			const needRole = roleConfig.onReaction;
			if (needRole > role) {
				if (!hideNotiMessage.needRoleToUseCmdOnReaction) {
					if (needRole == 1)
						return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminToUseOnReaction", commandName));
					else if (needRole == 2)
						return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2ToUseOnReaction", commandName));
				}
				else {
					return true;
				}
			}
			// —————————————————————————————————————————————— //

			const time = getTime("DD/MM/YYYY HH:mm:ss");
			try {
				if (!command)
					throw new Error(`Cannot find command with commandName: ${commandName}`);
				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
				const args = [];
				createMessageSyntaxError(commandName);
				if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
					return;
				await command.onReaction({
					...parameters,
					Reaction,
					args,
					commandName,
					getLang: getText2
				});
				log.info("onReaction", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${event.reaction}`);
			}
			catch (err) {
				log.err("onReaction", `An error occurred when calling the command onReaction ${commandName}`, err);
				await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred4", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
			}
		}


		/*
		 +------------------------------------------------+
		 |                 EVENT COMMAND                  |
		 +------------------------------------------------+
		*/
		async function handlerEvent(onlyNames) {
			const { author } = event;
			const allEventCommand = GoatBot.eventCommands.entries();
			for (const [key] of allEventCommand) {
				const getEvent = GoatBot.eventCommands.get(key);
				if (!getEvent)
					continue;
				const commandName = getEvent.config.name;
				if (onlyNames && !onlyNames.includes(commandName)) continue;
				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/events/${langCode}.js`, prefix, getEvent);
				const time = getTime("DD/MM/YYYY HH:mm:ss");
				try {
					const handler = await getEvent.onStart({
						...parameters,
						commandName,
						getLang: getText2
					});
					if (typeof handler == "function") {
						await handler();
						log.info("EVENT COMMAND", `Event: ${commandName} | ${author} | ${userData.name} | ${threadID}`);
					}
				}
				catch (err) {
					log.err("EVENT COMMAND", `An error occurred when calling the command event ${commandName}`, err);
					await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred5", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
				}
			}
		}


		/*
		 +------------------------------------------------+
		 |                    ON EVENT                    |
		 +------------------------------------------------+
		*/
		async function onEvent() {
			const allOnEvent = GoatBot.onEvent || [];
			const args = [];
			const { author } = event;
			for (const key of allOnEvent) {
				if (typeof key !== "string")
					continue;
				const command = GoatBot.commands.get(key);
				if (!command)
					continue;
				const commandName = command.config.name;
				const time = getTime("DD/MM/YYYY HH:mm:ss");
				createMessageSyntaxError(commandName);

				const getText2 = createGetText2(langCode, `${process.cwd()}/languages/events/${langCode}.js`, prefix, command);

				if (typeof command.onEvent != "function") continue;
				if (getType(command.onEvent) == "Function") {
					const defaultOnEvent = command.onEvent;
					// convert to AsyncFunction
					command.onEvent = async function () {
						return defaultOnEvent(...arguments);
					};
				}

				command.onEvent({
					...parameters,
					args,
					commandName,
					getLang: getText2
				})
					.then(async (handler) => {
						if (typeof handler == "function") {
							try {
								await handler();
								log.info("onEvent", `${commandName} | ${author} | ${userData.name} | ${threadID}`);
							}
							catch (err) {
								message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred6", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
								log.err("onEvent", `An error occurred when calling the command onEvent ${commandName}`, err);
							}
						}
					})
					.catch(err => {
						log.err("onEvent", `An error occurred when calling the command onEvent ${commandName}`, err);
					});
			}
		}

		/*
		 +------------------------------------------------+
		 |                    PRESENCE                    |
		 +------------------------------------------------+
		*/
		async function presence() {
			// Your code here
		}

		/*
		 +------------------------------------------------+
		 |                  READ RECEIPT                  |
		 +------------------------------------------------+
		*/
		async function read_receipt() {
			// Your code here
		}

		/*
		 +------------------------------------------------+
		 |                   		 TYP                    	|
		 +------------------------------------------------+
		*/
		async function typ() {
			// Your code here
		}

		return {
			onAnyEvent,
			onFirstChat,
			onChat,
			onStart,
			onReaction,
			onReply,
			onEvent,
			handlerEvent,
			presence,
			read_receipt,
			typ
		};
	};
};
