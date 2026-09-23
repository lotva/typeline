import { ISO_TO_PRESET, TOP_LANG_IDS } from './language-config.mjs'
import { mergeCldrPunct } from './punctuation.mjs'

function charsToUniqueString(chars) {
	return [...new Set(chars.filter(Boolean))].join('')
}

const CASED_SCRIPTS = new Set(['Adlm', 'Armn', 'Cher', 'Cyrl', 'Grek', 'Latn'])
// In these scripts gflanguages marks are optional diacritics for the main
// orthography. In other scripts they are needed to write ordinary words.
const OPTIONAL_MARK_SCRIPTS = new Set(['Arab', 'Cyrl', 'Grek', 'Hebr', 'Latn'])

function localeFromLangId(langId) {
	return langId.split('_')[0]
}

function isMtavruli(cp) {
	return cp >= 0x1c90 && cp <= 0x1cbf
}

function singleCaseMapped(source, mapped) {
	if (!mapped || mapped === source) return null
	const chars = [...mapped]
	if (chars.length !== 1) return null
	const cp = chars[0].codePointAt(0)
	if (isMtavruli(cp)) return null
	return chars[0]
}

function caseCounterparts(char, locale) {
	let upper
	let lower
	try {
		upper = char.toLocaleUpperCase(locale)
		lower = char.toLocaleLowerCase(locale)
	} catch {
		upper = char.toUpperCase()
		lower = char.toLowerCase()
	}
	return [singleCaseMapped(char, upper), singleCaseMapped(char, lower)].filter(Boolean)
}

function expandCasedAlphabet(chars, langId, script, notRequired) {
	if (!CASED_SCRIPTS.has(script)) return chars
	const locale = localeFromLangId(langId)
	const out = [...chars]
	const seen = new Set(chars)
	for (const ch of chars) {
		for (const mapped of caseCounterparts(ch, locale)) {
			if (notRequired.has(mapped) || seen.has(mapped)) continue
			seen.add(mapped)
			out.push(mapped)
		}
	}
	return out
}

function buildCharacterSets(langId, data) {
	const notRequired = new Set(data.not_required ?? [])
	const requiredChars = expandCasedAlphabet(
		(data.base ?? []).filter((c) => !notRequired.has(c)),
		langId,
		data.script,
		notRequired,
	)
	const baseStr = charsToUniqueString(requiredChars)
	if (!baseStr) return null

	const baseSet = new Set(baseStr)
	const marksAreRequired = !OPTIONAL_MARK_SCRIPTS.has(data.script)
	const markStr = marksAreRequired
		? charsToUniqueString([...(data.marks ?? []).join('')].filter((c) => !baseSet.has(c)))
		: ''
	const coreSet = new Set([...Array.from(baseStr), ...Array.from(markStr)])
	const optionalStr = charsToUniqueString(
		[...(data.not_required ?? [])].filter((c) => !coreSet.has(c)),
	)
	const auxStr = charsToUniqueString(
		expandCasedAlphabet(
			[...(data.auxiliary ?? []), ...(marksAreRequired ? [] : (data.marks ?? []))].filter(
				(c) => !coreSet.has(c),
			),
			langId,
			data.script,
			notRequired,
		).filter((c) => !coreSet.has(c)),
	)
	return { auxStr, baseStr, markStr, optionalStr }
}

function buildLanguageEntry(langId, data, topPreset) {
	const chars = buildCharacterSets(langId, data)
	if (!chars) return null
	const { baseStr, markStr, optionalStr, auxStr } = chars
	return {
		base: baseStr,
		isTop: TOP_LANG_IDS.has(langId),
		label: data.name,
		population: data.population,
		topPreset,
		...(markStr ? { marks: markStr } : {}),
		...(optionalStr ? { optional: optionalStr } : {}),
		...(auxStr ? { auxiliary: auxStr } : {}),
	}
}

function describeUnsupportedScripts(unsupportedScripts) {
	return [...unsupportedScripts.entries()]
		.toSorted((a, b) => b[1] - a[1])
		.map(([script, count]) => `${script}×${count}`)
		.join(', ')
}

function buildLanguages(rawLangs, punctuation) {
	const langEntries = []
	const unsupportedScripts = new Map()

	for (const [langId, data] of Object.entries(rawLangs)) {
		const topPreset = ISO_TO_PRESET[data.script]
		if (!topPreset) {
			const script = data.script || '(empty)'
			unsupportedScripts.set(script, (unsupportedScripts.get(script) ?? 0) + 1)
			continue
		}

		const entry = buildLanguageEntry(langId, data, topPreset)
		if (!entry) continue
		mergeCldrPunct(punctuation, langId, data)
		langEntries.push({ entry, langId, population: data.population })
	}

	if (unsupportedScripts.size > 0) {
		throw new Error(
			`Unmapped gflanguages scripts: ${describeUnsupportedScripts(unsupportedScripts)}`,
		)
	}

	const sorted = langEntries.toSorted((a, b) => b.population - a.population)
	return Object.fromEntries(sorted.map(({ langId, entry }) => [langId, entry]))
}

export { buildLanguages }
