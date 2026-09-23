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
	ok(meta.presets['Cyrillic Extended'].codePoints.includes('\u1C89'))
	ok(meta.presets['Cyrillic Extended'].codePoints.includes('\u1C8A'))

	const { GlyphIndex } = await import('../../src/modules/corpus/glyph-index')
	const originalFetch = globalThis.fetch
	globalThis.fetch = async () => new Response(await readPublicAsset('glyph-index.bin'))
	try {
		const index = await GlyphIndex.initialize()
		deepStrictEqual(index.lookup(0x1c89)?.script, 'cyrillic')
		deepStrictEqual(index.lookup(0x11bc0)?.script, 'sunuwar')
	} finally {
		globalThis.fetch = originalFetch
	}
})

test('does not overlap Vietnamese unique letters with Latin Extended', () => {
	const latinExt = new Set(meta.presets['Latin Extended'].codePoints)
	for (let cp = 0x1ea0; cp <= 0x1ef9; cp++) {
		deepStrictEqual(latinExt.has(String.fromCodePoint(cp)), false)
	}
	ok(meta.presets.Vietnamese.codePoints.includes('\u1EA0'))
})

test('keeps Latin letters after the Vietnamese block in Latin Extended', () => {
	ok(meta.presets['Latin Extended'].codePoints.includes('\u1EFA'))
	ok(meta.presets['Latin Extended'].codePoints.includes('\u1EFF'))
})

test('pairs distant Cherokee case counterparts', () => {
	const cherokee = meta.languages.chr_Cher
	ok(cherokee)
	ok(cherokee.base.includes('\u13A0'))
	ok(cherokee.base.includes('\uAB70'))
})

test('keeps Armenian ligatures in the Armenian block, not Latin', () => {
	ok(!meta.presets.Armenian.codePoints.includes('\uFB00'))
	ok(meta.presets.Armenian.codePoints.includes('\uFB13'))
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

test('keeps plus in shared punctuation and the number sign with Russian', () => {
	ok(meta.punctuation.common.includes('+'))
	ok(meta.presets.Punctuation.codePoints.includes('+'))
	ok(Object.values(meta.punctuation.perLanguage).every((chars) => !chars.includes('+')))
	ok(meta.punctuation.perLanguage.ru_Cyrl.includes('№'))
})

test('keeps the full shared typographic set in Punctuation', () => {
	const expected =
		'•·≠≤≥±×÷←↑→↓↔↕↖↗↘↙\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
	for (const char of expected) {
		ok(meta.punctuation.common.includes(char), `missing U+${char.codePointAt(0)!.toString(16)}`)
		ok(meta.presets.Punctuation.codePoints.includes(char))
	}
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
	ok(meta.presets.Latin.codePoints.includes(' '))
	ok(meta.presets['Latin Supplement'].codePoints.includes('\u00A0'))
	ok(meta.presets.Han.codePoints.includes('\u3000'))
	ok(meta.presets.Punctuation.codePoints.includes(' '))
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
	ok(meta.presets.Punctuation.codePoints.includes(','))
})

test('uses locale-sensitive case pairs for Turkish', () => {
	const turkish = meta.languages.tr_Latn
	ok(turkish.base.includes('i'))
	ok(turkish.base.includes('İ'))
	ok(turkish.base.includes('ı'))
	ok(turkish.base.includes('I'))
})

test('keeps ZWNJ and ZWJ in script extras, outside preset coverage', () => {
	ok(!meta.presets.Hebrew.codePoints.includes('\u200C'))
	ok(!meta.presets.Hebrew.codePoints.includes('\u200D'))
	ok(!meta.presets.Arabic.codePoints.includes('\u200C'))
	ok(!meta.presets.Devanagari.codePoints.includes('\u200C'))
	ok(meta.punctuation.perScript.hebrew.includes('\u200C'))
	ok(meta.punctuation.perScript.arabic.includes('\u200D'))
	ok(meta.punctuation.perScript.devanagari.includes('\u200C'))
})
