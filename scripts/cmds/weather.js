const axios = require("axios");

module.exports = {
	config: {
		name: "weather",
		version: "2.0",
		author: "Excited OVI",
		countDown: 5,
		role: 0,
		description: {
			vi: "xem dự báo thời tiết hiện tại và 5 ngày sau",
			en: "view the current and next 5 days weather forecast"
		},
		category: "ai",
		guide: {
			vi: "{pn} <địa điểm>",
			en: "{pn} <location>"
		}
	},

	langs: {
		vi: {
			syntaxError: "🌤️ জায়গার নাম দাও। যেমন: -weather Dhaka",
			notFound: "😔 \"%1\" জায়গাটা খুঁজে পাওয়া যায়নি। নামটা ঠিক করে আবার দাও।",
			error: "😔 দুঃখিত, এখন আবহাওয়া আনা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"
		},
		en: {
			syntaxError: "🌤️ জায়গার নাম দাও। যেমন: -weather Dhaka",
			notFound: "😔 \"%1\" জায়গাটা খুঁজে পাওয়া যায়নি। নামটা ঠিক করে আবার দাও।",
			error: "😔 দুঃখিত, এখন আবহাওয়া আনা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।"
		}
	},

	onStart: async function ({ args, message, getLang }) {
		const area = args.join(" ").trim();
		if (!area) return message.reply(getLang("syntaxError"));

		try {
			// wttr.in: free, no API key needed (old AccuWeather key is dead)
			const { data } = await axios.get(`https://wttr.in/${encodeURIComponent(area)}`, {
				params: { format: "j1" },
				timeout: 25000,
				headers: { "User-Agent": "curl/8.0" }
			});

			const cur = data && data.current_condition && data.current_condition[0];
			if (!cur) return message.reply(getLang("notFound", area));

			const near = (data.nearest_area && data.nearest_area[0]) || {};
			const country = near.country && near.country[0] && near.country[0].value;
			const place = country ? `${area}, ${country}` : area;

			const desc = (cur.weatherDesc && cur.weatherDesc[0] && cur.weatherDesc[0].value) || "";
			let msg = `🌤️ আবহাওয়া: ${place}\n`
				+ `━━━━━━━━━━━━━━\n`
				+ `🌡️ এখন: ${cur.temp_C}°C (অনুভূত হচ্ছে ${cur.FeelsLikeC}°C)\n`
				+ `☁️ অবস্থা: ${desc}\n`
				+ `💧 আর্দ্রতা: ${cur.humidity}%\n`
				+ `🌬️ বাতাস: ${cur.windspeedKmph} km/h (${cur.winddir16Point})\n`
				+ `👁️ দৃশ্যমানতা: ${cur.visibility} km\n`
				+ `☀️ UV: ${cur.uvIndex}`;

			const days = Array.isArray(data.weather) ? data.weather.slice(0, 3) : [];
			if (days.length) {
				msg += `\n━━━━━━━━━━━━━━\n📅 আগামী দিনগুলো:`;
				for (const d of days) {
					const astro = (d.astronomy && d.astronomy[0]) || {};
					msg += `\n• ${d.date}: ${d.mintempC}°C - ${d.maxtempC}°C`
						+ (astro.sunrise ? ` | 🌅 ${astro.sunrise} 🌄 ${astro.sunset}` : "");
				}
			}

			return message.reply(msg);
		} catch (err) {
			console.error("weather error:", err.message);
			if (err.response && err.response.status === 404)
				return message.reply(getLang("notFound", area));
			return message.reply(getLang("error"));
		}
	}
};
