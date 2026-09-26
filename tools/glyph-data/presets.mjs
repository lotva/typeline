import {
	PRESETS_BY_SCRIPT,
	PRESETS_UNICODE,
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

function codePointsToRanges(codePoints) {
	const ranges = []
	for (const codePoint of codePoints) {
		const last = ranges.at(-1)
		if (last && codePoint === last[1] + 1) last[1] = codePoint
		else ranges.push([codePoint, codePoint])
	}
	return ranges
}

function presetMeta(name, codePoints) {
	return {
		codePointCount: codePoints.length,
		description: PRESET_DESCRIPTIONS[name] ?? null,
		group: PRESET_GROUP[name],
		label: name,
		ranges: codePointsToRanges(codePoints),
	}
}

function buildPresets(records, recordsByCp) {
	const sharedCPs = [...new Set(Array.from(PUNCTUATION.common, (c) => c.codePointAt(0)))]
		.filter((cp) => cp >= 0x0020)
		.toSorted((a, b) => a - b)
	const presets = { Essentials: presetMeta('Essentials', sharedCPs) }
	for (const [name, unicodeRange] of Object.entries(PRESETS_UNICODE)) {
		const allCPs = parseUnicodeRange(unicodeRange)
		const sigCPs = buildSignificantCPs([...allCPs], recordsByCp)
		presets[name] = presetMeta(name, sigCPs)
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
			...presetMeta(name, cps),
			description: `${name} script`,
			group,
		}
	}

	const latinCPs = new Set(
		presets.Latin.ranges.flatMap(([start, end]) =>
			Array.from({ length: end - start + 1 }, (_, index) => start + index),
		),
	)
	for (const codePoint of sharedCPs) latinCPs.add(codePoint)
	presets.Latin = presetMeta(
		'Latin',
		[...latinCPs].toSorted((a, b) => a - b),
	)

	return presets
}

export { buildPresets }
