// oxlint-disable sort-keys, prefer-template
const SHAPING_CONTROLS = '\u200C\u200D' // ZWNJ, ZWJ — subset extras, not preset coverage

const PUNCTUATION = {
	common:
		' ' +
		'.,;:!?()[]{}' +
		'"\'\u2018\u2019\u201C\u201D' + // “ ” ‘ ’
		'\u2039\u203A\u00AB\u00BB' + // ‹ › « »
		'\u201A\u201E' + // ‚ „
		'/\\*@&#%_\u2022\u2026\u00B7' + // • … ·
		'-\u2010\u2011\u2012\u2013\u2014\u2015\u2212' + // Hyphens, dashes, minus
		'+=<>|~$\u00B1\u00D7\u00F7\u2260\u2264\u2265' +
		'\u2190\u2191\u2192\u2193\u2194\u2195\u2196\u2197\u2198\u2199' +
		'\u00A0\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u202F\u205F' +
		'\u0387' + // Greek ano teleia
		'0123456789',

	perScript: {
		latin: '^`\u02DA\u00B0', // ^ ` ˚ °
		cyrillic: '',
		arabic: '\u060C\u061B\u061F\u066D\u06D4' + SHAPING_CONTROLS,
		armenian: '\u055A\u055B\u055C\u055D\u055E\u055F\u058A',
		bengali: SHAPING_CONTROLS,
		devanagari: '\u0964\u0965' + SHAPING_CONTROLS,
		ethiopic: '\u1361\u1362\u1363\u1364\u1365\u1366',
		georgian: '\u10FB',
		gujarati: SHAPING_CONTROLS,
		gurmukhi: SHAPING_CONTROLS,
		han: '\u3001\u3002\u300A\u300B\u300C\u300D\u3010\u3011\u30FB\u301C',
		hangul: '\u3001\u3002\uFF01\uFF1F',
		hebrew: '\u05BE\u05F3\u05F4' + SHAPING_CONTROLS,
		javanese: SHAPING_CONTROLS,
		kana: '\u3001\u3002\u300A\u300B\u300C\u300D\u3010\u3011\u30FB\u301C',
		kannada: SHAPING_CONTROLS,
		khmer: '\u17D4\u17D5\u17D6',
		malayalam: SHAPING_CONTROLS,
		myanmar: '\u104A\u104B',
		oriya: SHAPING_CONTROLS,
		sinhala: SHAPING_CONTROLS,
		syriac: SHAPING_CONTROLS,
		tamil: SHAPING_CONTROLS,
		telugu: SHAPING_CONTROLS,
		tibetan: '\u0F0D\u0F0E\u0F0F\u0F11',
	},

	perLanguage: {
		// Locale currency / number-sign extras (not shared across the whole script)
		ru_Cyrl: '\u2116\u20BD', // № ₽
		uk_Cyrl: '\u2116\u20B4', // № ₴
		kk_Cyrl: '\u2116\u20B8', // № ₸
		be_Cyrl: '\u2116',
		bg_Cyrl: '\u2116',
		sr_Cyrl: '\u2116',
		mk_Cyrl: '\u2116',
		mn_Cyrl: '\u2116\u20AE', // № ₮
		ky_Cyrl: '\u2116',
		tg_Cyrl: '\u2116',
		tt_Cyrl: '\u2116',
		ba_Cyrl: '\u2116',
		cv_Cyrl: '\u2116',
	},
}

export { PUNCTUATION }

function clonePunctuation() {
	return {
		common: PUNCTUATION.common,
		perLanguage: { ...PUNCTUATION.perLanguage },
		perScript: { ...PUNCTUATION.perScript },
	}
}

function mergeCldrPunct(punctuation, langId, data) {
	const extra = [...(data.punctuation ?? []), ...(data.numerals ?? [])]
	if (extra.length === 0) return

	const seen = new Set([...punctuation.common, ...(punctuation.perLanguage[langId] ?? '')])
	let added = ''
	for (const token of extra) {
		for (const ch of token) {
			if (seen.has(ch) || ch.codePointAt(0) < 0x20) continue
			seen.add(ch)
			added += ch
		}
	}
	if (added) punctuation.perLanguage[langId] = (punctuation.perLanguage[langId] ?? '') + added
}

export { clonePunctuation, mergeCldrPunct }
