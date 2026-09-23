import {
	PRESETS_UNICODE,
	PRESETS_BY_SCRIPT,
	PRESET_DESCRIPTIONS,
	PRESET_GROUP,
} from './preset-config.mjs'
import { PUNCTUATION } from './punctuation.mjs'

function parseUnicodeRange(s) {
	const cps = new Set()
	for (const part of s.split(',')) {
		const trimmed = part.trim()
		if (!trimmed.startsWith('U+')) continue
		const val = trimmed.slice(2)
		if (val.includes('-')) {
			const [a, b] = val.split('-')
			for (let cp = parseInt(a, 16); cp <= parseInt(b, 16); cp++) cps.add(cp)
		} else {
			cps.add(parseInt(val, 16))
		}
	}
	return cps
}

// Significant CPs for presets: letters, marks, numbers, punctuation, symbols, spaces.
// Format controls (ZWNJ/ZWJ) stay out of coverage — they live on perScript as subset extras.
const PRESET_CATEGORIES = new Set([
	'Letter',
	'Mark',
	'Number',
	'Punctuation',
	'Separator',
	'Symbol',
])

function buildSignificantCPs(allCPs, recordsByCp) {
	const list = [...allCPs].toSorted((a, b) => a - b)
	return list.filter((cp) => {
		const record = recordsByCp.get(cp)
		if (!record) return false
		return PRESET_CATEGORIES.has(record[2])
	})
}

function buildPresets(records, recordsByCp) {
	const presets = {}
	for (const [name, unicodeRange] of Object.entries(PRESETS_UNICODE)) {
		const allCPs = parseUnicodeRange(unicodeRange)
		const sigCPs = buildSignificantCPs([...allCPs], recordsByCp)
		presets[name] = {
			codePoints: sigCPs.map((cp) => String.fromCodePoint(cp)).join(''),
			description: PRESET_DESCRIPTIONS[name] ?? null,
			group: PRESET_GROUP[name],
			label: name,
		}
	}
	const codePointsByScript = new Map()
	for (const [cp, script] of records) {
		if (!script) continue
		if (!codePointsByScript.has(script)) codePointsByScript.set(script, [])
		codePointsByScript.get(script).push(cp)
	}
	for (const [name, group] of Object.entries(PRESETS_BY_SCRIPT)) {
		const cps = buildSignificantCPs(codePointsByScript.get(group) ?? [], recordsByCp)
		if (cps.length === 0) throw new Error(`No Unicode codepoints found for ${name}`)
		presets[name] = {
			codePoints: cps.map((cp) => String.fromCodePoint(cp)).join(''),
			description: `${name} script`,
			group,
			label: name,
		}
	}

	const punctCommonCPs = [...new Set(Array.from(PUNCTUATION.common, (c) => c.codePointAt(0)))]
		.filter((cp) => cp >= 0x0020)
		.toSorted((a, b) => a - b)
	presets.Punctuation = {
		codePoints: punctCommonCPs.map((cp) => String.fromCodePoint(cp)).join(''),
		description: 'Common punctuation, dashes, quotes, and spaces',
		group: 'punctuation',
		label: 'Punctuation',
	}

	return presets
}

export { buildPresets }
