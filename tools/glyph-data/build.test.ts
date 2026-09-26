import { deepStrictEqual, ok } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import meta from '../../public/script-meta.json' with { type: 'json' }
import { buildLanguages } from './languages.mjs'
import { clonePunctuation } from './punctuation.mjs'

const PUBLIC_DIR = new URL('../../public/', import.meta.url)

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
}

function presetIncludes(preset: { ranges: number[][] }, char: string) {
	const codePoint = char.codePointAt(0)!
	return preset.ranges.some(([start, end]) => codePoint >= start && codePoint <= end)
}

test('keeps Cyrillic currencies on the language, not the whole script', () => {
	deepStrictEqual(meta.punctuation.perScript.cyrillic?.includes('₽') ?? false, false)
	ok(meta.punctuation.perLanguage.ru_Cyrl.includes('₽'))
	ok(meta.punctuation.perLanguage.uk_Cyrl.includes('₴'))
	ok(meta.punctuation.perLanguage.kk_Cyrl.includes('₸'))
	ok(meta.punctuation.perLanguage.mn_Cyrl.includes('₮'))
	for (const id of [
		'ru_Cyrl',
		'uk_Cyrl',
		'kk_Cyrl',
		'be_Cyrl',
		'bg_Cyrl',
		'sr_Cyrl',
		'mk_Cyrl',
		'mn_Cyrl',
		'ky_Cyrl',
		'tg_Cyrl',
		'tt_Cyrl',
		'ba_Cyrl',
		'cv_Cyrl',
	] as const) {
		ok(meta.punctuation.perLanguage[id].includes('№'), id)
	}
})

test('includes every gflanguages script with a base exemplar', () => {
	deepStrictEqual(Object.keys(meta.languages).length, 1_069)
	for (const id of [
		'sa_Nand',
		'hnn_Hano',
		'kkh_Lana',
		'bug_Bugi',
		'dv_Thaa',
		'vai_Vaii',
		'suz_Sunu',
		'dyu_Nkoo',
		'ban_Bali',
		'ccp_Cakm',
		'sat_Olck',
		'bbc_Batk',
		'bax_Bamu',
		'su_Sund',
		'nst_Tnsa',
		'txo_Toto',
	] as const) {
		const language = meta.languages[id]
		ok(language, id)
		ok(Object.hasOwn(meta.presets, language.topPreset), id)
	}
})

test('uses Unicode 18 for generated presets and the glyph index', async () => {
	deepStrictEqual(meta.unicodeVersion, '18.0.0')
	ok(presetIncludes(meta.presets['Cyrillic Extended'], '\u1C89'))
	ok(presetIncludes(meta.presets['Cyrillic Extended'], '\u1C8A'))

	const indexBytes = await readPublicAsset('glyph-index.bin')
	deepStrictEqual(new TextDecoder().decode(indexBytes.subarray(0, 4)), 'TGLI')
	ok(indexBytes.byteLength < 30_000)

	const { GlyphIndex } = await import('../../src/modules/corpus/glyph-index')
	const originalFetch = globalThis.fetch
	globalThis.fetch = async () => new Response(indexBytes)
	try {
		const index = await GlyphIndex.initialize()
		deepStrictEqual(index.lookup(0x1c89)?.script, 'cyrillic')
		deepStrictEqual(index.lookup(0x11bc0)?.script, 'sunuwar')
		deepStrictEqual(index.lookup(0x4e00)?.script, 'han')
		deepStrictEqual(index.lookup(0x9fff)?.script, 'han')
		deepStrictEqual(index.lookup(0x0378), null)
	} finally {
		globalThis.fetch = originalFetch
	}
})

test('does not overlap Vietnamese unique letters with Latin Extended', () => {
	const latinExt = meta.presets['Latin Extended']
	for (let cp = 0x1ea0; cp <= 0x1ef9; cp++) {
		deepStrictEqual(presetIncludes(latinExt, String.fromCodePoint(cp)), false)
	}
	ok(presetIncludes(meta.presets.Vietnamese, '\u1EA0'))
})

test('keeps script-specific currencies out of Latin Extended', () => {
	const latinExtended = meta.presets['Latin Extended']
	for (const currency of ['₫', '₪', '₴']) {
		deepStrictEqual(presetIncludes(latinExtended, currency), false, currency)
	}
})

test('keeps Korean tone marks in Hangul, not Han', () => {
	for (const toneMark of ['〮', '〯']) {
		ok(presetIncludes(meta.presets.Hangul, toneMark))
		deepStrictEqual(presetIncludes(meta.presets.Han, toneMark), false)
	}
})

test('stores every preset as sorted non-overlapping ranges', () => {
	for (const [id, preset] of Object.entries(meta.presets)) {
		let previousEnd = -1
		let count = 0
		for (const [start, end] of preset.ranges) {
			ok(start > previousEnd, id)
			ok(end >= start, id)
			count += end - start + 1
			previousEnd = end
		}
		deepStrictEqual(count, preset.codePointCount, id)
	}
})

test('keeps Latin letters after the Vietnamese block in Latin Extended', () => {
	ok(presetIncludes(meta.presets['Latin Extended'], '\u1EFA'))
	ok(presetIncludes(meta.presets['Latin Extended'], '\u1EFF'))
})

test('pairs distant Cherokee case counterparts', () => {
	const cherokee = meta.languages.chr_Cher
	ok(cherokee)
	ok(cherokee.base.includes('\u13A0'))
	ok(cherokee.base.includes('\uAB70'))
})

test('keeps Armenian ligatures in the Armenian block, not Latin', () => {
	ok(!presetIncludes(meta.presets.Armenian, '\uFB00'))
	ok(presetIncludes(meta.presets.Armenian, '\uFB13'))
})

test('groups Japanese with Han and ships a Vietnamese preset', () => {
	deepStrictEqual(meta.languages.ja_Jpan.topPreset, 'Han')
	ok(meta.presets.Vietnamese)
	ok(meta.presets.Adlam)
	ok(meta.presets.Syriac)
})

test('requires structural Adlam marks without inventing marks for Armenian or Cherokee', () => {
	deepStrictEqual(meta.languages.ff_Adlm.marks, '𞥄𞥅𞥆𞥋')
	deepStrictEqual(Object.hasOwn(meta.languages.hy_Armn, 'marks'), false)
	deepStrictEqual(Object.hasOwn(meta.languages.chr_Cher, 'marks'), false)
})

test('assigns a script to script-specific digits', async () => {
	const indexBytes = await readPublicAsset('glyph-index.bin')
	const { GlyphIndex } = await import('../../src/modules/corpus/glyph-index')
	const originalFetch = globalThis.fetch
	globalThis.fetch = async () => new Response(indexBytes)
	try {
		const index = await GlyphIndex.initialize()
		const arabicDigit = index.lookupMany([0x0660]).get(0x0660)
		deepStrictEqual(arabicDigit?.script, 'arabic')
		const latinDigit = index.lookupMany([0x0030]).get(0x0030)
		deepStrictEqual(latinDigit?.script, null)
	} finally {
		globalThis.fetch = originalFetch
	}
})

test('maps not_required letters to optional without adding them back through case expansion', () => {
	const raw = {
		de_Latn: {
			base: ['ß', 'ẞ'],
			name: 'German',
			not_required: ['ẞ'],
			population: 1,
			script: 'Latn',
		},
		en_Latn: {
			base: ['a', 'A'],
			name: 'English',
			not_required: ['A'],
			population: 1,
			script: 'Latn',
		},
	}
	const languages = buildLanguages(raw, clonePunctuation())

	deepStrictEqual(languages.de_Latn.base, 'ß')
	deepStrictEqual(languages.de_Latn.optional, 'ẞ')
	deepStrictEqual(languages.en_Latn.base, 'a')
	deepStrictEqual(languages.en_Latn.optional, 'A')

	const german = meta.languages.de_Latn
	ok(german.base.includes('ß'))
	ok(!german.base.includes('ẞ'))
	ok(german.optional?.includes('ẞ'))
})

test('keeps plus in shared typography and the number sign with Russian', () => {
	ok(meta.punctuation.common.includes('+'))
	ok(presetIncludes(meta.presets.Essentials, '+'))
	ok(Object.values(meta.punctuation.perLanguage).every((chars) => !chars.includes('+')))
	ok(meta.punctuation.perLanguage.ru_Cyrl.includes('№'))
})

test('keeps the full shared typographic set in Essentials', () => {
	deepStrictEqual(Object.keys(meta.presets)[0], 'Essentials')
	const expected =
		'•·≠≤≥±×÷←↑→↓↔↕↖↗↘↙\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
	for (const char of expected) {
		ok(meta.punctuation.common.includes(char), `missing U+${char.codePointAt(0)!.toString(16)}`)
		ok(presetIncludes(meta.presets.Essentials, char))
	}
})

test('includes shared typography in the Latin core preset', () => {
	for (const character of meta.punctuation.common) {
		ok(
			presetIncludes(meta.presets.Latin, character),
			`missing U+${character.codePointAt(0)!.toString(16)}`,
		)
	}
})

test('keeps Greek ano teleia out of shared typography', () => {
	deepStrictEqual(meta.punctuation.common.includes('·'), false)
	deepStrictEqual(presetIncludes(meta.presets.Essentials, '·'), false)
	ok(presetIncludes(meta.presets.Greek, '·'))
})

test('does not repeat shared punctuation in script or language extras', () => {
	const common = new Set(meta.punctuation.common)
	for (const chars of [
		...Object.values(meta.punctuation.perScript),
		...Object.values(meta.punctuation.perLanguage),
	]) {
		deepStrictEqual(
			Array.from(chars).filter((char) => common.has(char)),
			[],
		)
	}
})

test('keeps ordinary spaces in presets and shared punctuation', () => {
	ok(presetIncludes(meta.presets.Latin, ' '))
	ok(presetIncludes(meta.presets['Latin Supplement'], '\u00A0'))
	ok(presetIncludes(meta.presets.Han, '\u3000'))
	ok(presetIncludes(meta.presets.Essentials, ' '))
	ok(meta.punctuation.common.includes(' '))
})

test('includes both cases in the Russian alphabet', () => {
	const russian = meta.languages.ru_Cyrl
	ok(russian.base.includes('а'))
	ok(russian.base.includes('А'))
})

test('does not require Mtavruli for Georgian', () => {
	const georgian = meta.languages.ka_Geor
	ok(georgian)
	ok(
		Array.from(georgian.base).every((ch) => {
			const cp = ch.codePointAt(0)!
			return cp < 0x1c90 || cp > 0x1cbf
		}),
	)
})

test('keeps Arabic punctuation specific to its script', () => {
	ok(meta.punctuation.perScript.arabic.includes('\u060C'))
	ok(meta.punctuation.perScript.arabic.includes('\u061F'))
	ok(presetIncludes(meta.presets.Essentials, ','))
})

test('uses locale-sensitive case pairs for Turkish', () => {
	const turkish = meta.languages.tr_Latn
	ok(turkish.base.includes('i'))
	ok(turkish.base.includes('İ'))
	ok(turkish.base.includes('ı'))
	ok(turkish.base.includes('I'))
})

test('keeps ZWNJ and ZWJ in script extras, outside preset coverage', () => {
	ok(!presetIncludes(meta.presets.Hebrew, '\u200C'))
	ok(!presetIncludes(meta.presets.Hebrew, '\u200D'))
	ok(!presetIncludes(meta.presets.Arabic, '\u200C'))
	ok(!presetIncludes(meta.presets.Devanagari, '\u200C'))
	ok(meta.punctuation.perScript.hebrew.includes('\u200C'))
	ok(meta.punctuation.perScript.arabic.includes('\u200D'))
	ok(meta.punctuation.perScript.devanagari.includes('\u200C'))
})
