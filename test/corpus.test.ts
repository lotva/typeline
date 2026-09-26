import { deepStrictEqual, ok } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import meta from '../public/script-meta.json' with { type: 'json' }
import { Corpus } from '../src/modules/corpus/corpus'

const PUBLIC_DIR = new URL('../public/', import.meta.url)

function codePoints(text: string): Set<number> {
	return new Set(Array.from(text, (character) => character.codePointAt(0)!))
}

function presetCodePoints(preset: { ranges: number[][] }): Set<number> {
	const result = new Set<number>()
	for (const [start, end] of preset.ranges) {
		for (let codePoint = start; codePoint <= end; codePoint++) result.add(codePoint)
	}
	return result
}

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
}

async function loadCorpus() {
	const originalFetch = globalThis.fetch

	globalThis.fetch = async (input) => {
		const url =
			typeof input === 'string'
				? input
				: input instanceof URL
					? input.pathname
					: new URL(input.url).pathname
		const path = url.replace(/^\//, '')
		return new Response(await readPublicAsset(path))
	}

	try {
		return await Corpus.initialize()
	} finally {
		globalThis.fetch = originalFetch
	}
}

const corpus = await loadCorpus()

test('keeps auxiliary separate even when the font has only one extra glyph', () => {
	const indonesian = meta.languages.id_Latn
	const analyze = (extra: string) =>
		corpus
			.analyze(codePoints(`${indonesian.base}${extra}`))
			.scriptGroups.flatMap((group) => group.allLangs)

	const baseOnly = analyze('')
	const oneExtra = analyze('Å')
	const bothExtras = analyze('Åå')
	const base = baseOnly.find((lang) => lang.id === 'id_Latn')
	const withOne = oneExtra.find((lang) => lang.id === 'id_Latn')
	const withBoth = bothExtras.find((lang) => lang.id === 'id_Latn')
	ok(base)
	ok(withOne)
	ok(withBoth)
	deepStrictEqual(withOne.subsetCPs, base.subsetCPs)
	deepStrictEqual(withBoth.subsetCPs, base.subsetCPs)
	ok(!baseOnly.some((lang) => lang.id === 'id_Latn__aux'))

	const partialAux = oneExtra.find((lang) => lang.id === 'id_Latn__aux')
	const fullAux = bothExtras.find((lang) => lang.id === 'id_Latn__aux')
	ok(partialAux)
	ok(fullAux)
	deepStrictEqual(partialAux.subsetCPs, codePoints('Å'))
	deepStrictEqual(partialAux.supported, false)
	deepStrictEqual(fullAux.subsetCPs, codePoints('Åå'))
	deepStrictEqual(fullAux.supported, true)
})

test('hides a preset when the font has only an incidental character from it', () => {
	const latinWithOneVietnameseCharacter = codePoints(`${meta.languages.en_Latn.base}Ă`)
	const data = corpus.analyze(latinWithOneVietnameseCharacter)

	deepStrictEqual(
		data.presets.some((preset) => preset.id === 'Vietnamese'),
		false,
	)
})

test('includes an available optional glyph without requiring it for language support', () => {
	const german = meta.languages.de_Latn
	const optional = Array.from(german.optional ?? '')[0]
	ok(optional)
	const optionalCodePoint = optional.codePointAt(0)!

	const withoutOptional = corpus.analyze(codePoints(german.base))
	const de = withoutOptional.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'de_Latn')
	ok(de)
	deepStrictEqual(de.subsetCPs.has(optionalCodePoint), false)

	const withOptional = corpus.analyze(codePoints(`${german.base}${optional}`))
	const deWith = withOptional.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'de_Latn')
	ok(deWith)
	deepStrictEqual(deWith.subsetCPs.has(optionalCodePoint), true)
})

test('excludes shared punctuation and spaces from language subsets', () => {
	const russian = meta.languages.ru_Cyrl
	const data = corpus.analyze(codePoints(`${russian.base}+ `))
	const ru = data.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'ru_Cyrl')
	ok(ru)
	deepStrictEqual(ru.subsetCPs.has('+'.codePointAt(0)!), false)
	deepStrictEqual(ru.subsetCPs.has(' '.codePointAt(0)!), false)
})

test('hides a language when a required base character is missing', () => {
	const russian = meta.languages.ru_Cyrl
	const lowerOnly = Array.from(russian.base)
		.filter((ch) => ch === ch.toLocaleLowerCase('ru'))
		.join('')
	const missing = corpus.analyze(codePoints(lowerOnly))
	deepStrictEqual(
		missing.scriptGroups.flatMap((group) => group.allLangs).some((lang) => lang.id === 'ru_Cyrl'),
		false,
	)

	const data = corpus.analyze(codePoints(russian.base))
	const ru = data.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'ru_Cyrl')
	ok(ru)
})

test('adds per-script punctuation to a language subset, not common punctuation', () => {
	const arabic = meta.languages.ar_Arab
	ok(arabic)
	const extras = `${arabic.base},\u060C\u061F`
	const data = corpus.analyze(codePoints(extras))
	const ar = data.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'ar_Arab')
	ok(ar)
	deepStrictEqual(ar.subsetCPs.has(','.codePointAt(0)!), false)
	deepStrictEqual(ar.subsetCPs.has('\u060C'.codePointAt(0)!), true)
	deepStrictEqual(ar.subsetCPs.has('\u061F'.codePointAt(0)!), true)
})

test('adds script punctuation only to the base script preset', () => {
	const fontCodePoints = presetCodePoints(meta.presets['Latin Extended'])
	for (const codePoint of presetCodePoints(meta.presets.Latin)) fontCodePoints.add(codePoint)
	for (const character of meta.punctuation.perScript.latin) {
		fontCodePoints.add(character.codePointAt(0)!)
	}

	const presets = corpus.analyze(fontCodePoints).presets
	const latin = presets.find((preset) => preset.id === 'Latin')
	const latinExtended = presets.find((preset) => preset.id === 'Latin Extended')
	ok(latin)
	ok(latinExtended)

	for (const character of meta.punctuation.perScript.latin) {
		const codePoint = character.codePointAt(0)!
		deepStrictEqual(latin.codePoints.has(codePoint), true, character)
		deepStrictEqual(latinExtended.codePoints.has(codePoint), false, character)
	}
})

test('adds per-language extras only to that language subset', () => {
	const russian = meta.languages.ru_Cyrl
	const ruData = corpus.analyze(codePoints(`${russian.base}₽`))
	const ru = ruData.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'ru_Cyrl')
	ok(ru)
	deepStrictEqual(ru.subsetCPs.has('₽'.codePointAt(0)!), true)

	const bulgarian = meta.languages.bg_Cyrl
	const bgData = corpus.analyze(codePoints(`${bulgarian.base}₽`))
	const bg = bgData.scriptGroups
		.flatMap((group) => group.allLangs)
		.find((lang) => lang.id === 'bg_Cyrl')
	ok(bg)
	deepStrictEqual(bg.subsetCPs.has('₽'.codePointAt(0)!), false)
})
