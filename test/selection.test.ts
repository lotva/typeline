import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontData, PresetNode } from '../src/modules/corpus/types'

import { syncStorage } from '../src/modules/root/lib/persist'
import { CharactersModel, charactersCodec } from '../src/modules/root/modules/subsetter'

const A = 0x41
const B = 0x42
const C = 0x43
const D = 0x44

function preset(id: string, codePoints: number[]): PresetNode {
	return {
		codePoints: new Set(codePoints),
		description: null,
		group: id.toLowerCase(),
		id,
		isFunctional: false,
		label: id,
	}
}

function fontData({
	codePoints,
	languageCodePoints = codePoints,
	presetCodePoints = codePoints,
}: {
	codePoints: number[]
	languageCodePoints?: number[]
	presetCodePoints?: number[]
}): FontData {
	return {
		glyphGroups: [
			{
				glyphs: codePoints.map((codePoint) => ({
					category: 'Letter',
					char: String.fromCodePoint(codePoint),
					codePoint,
					script: 'latin',
					subCategory: null,
					unicode: `U+${codePoint.toString(16).toUpperCase()}`,
				})),
				label: 'Latin',
			},
		],
		presets: [preset('Latin', presetCodePoints)],
		scriptGroups: [
			{
				allLangs: [
					{
						id: 'en_Latn',
						isTop: true,
						label: 'English',
						population: 0,
						subsetCPs: new Set(languageCodePoints),
						supported: true,
						topPreset: 'Latin',
					},
				],
				presetId: 'Latin',
				showAll: true,
				topLangs: [],
				totalSupported: 1,
			},
		],
	}
}

test('returns to manual exclusions after temporary Unicode input is cleared', () => {
	using selection = new CharactersModel(
		signal<FontData | null>(fontData({ codePoints: [A, B, C, D] })),
	)

	selection.reset()
	selection.togglePreset('Latin')
	selection.toggleCodePointsBatch(new Set([A, B, C]), false)

	selection.setIncludeUnicodeRange('ABC')
	deepStrictEqual([...selection.activeCodePoints.value], [D, A, B, C])

	selection.setIncludeUnicodeRange('')
	deepStrictEqual([...selection.activeCodePoints.value], [D])
})

test('keeps valid Unicode selection while editing an incomplete range', () => {
	using selection = new CharactersModel(signal<FontData | null>(fontData({ codePoints: [A, B] })))

	selection.reset()
	selection.setIncludeUnicodeRange('U+41')
	selection.setIncludeUnicodeRange('U+ZZ')
	selection.toggleCodePoint(B)

	deepStrictEqual(selection.includeUnicodeRange.value, 'U+ZZ')
	deepStrictEqual(
		[...selection.activeCodePoints.value].toSorted((a, b) => a - b),
		[A, B],
	)
})

test('subtracts excluded unicodes from the selection', () => {
	using selection = new CharactersModel(
		signal<FontData | null>(fontData({ codePoints: [A, B, C] })),
	)

	selection.reset(true)
	selection.setExcludeUnicodeRange('U+42-43')

	deepStrictEqual([...selection.activeCodePoints.value], [A])
	deepStrictEqual([...selection.excludedCodePoints.value], [B, C])
})

test('removes a clicked glyph from Exclude unicodes and includes it', () => {
	using selection = new CharactersModel(
		signal<FontData | null>(fontData({ codePoints: [A, B, C] })),
	)

	selection.reset(true)
	selection.setExcludeUnicodeRange('U+42-43')
	selection.toggleCodePoint(B)

	deepStrictEqual([...selection.activeCodePoints.value], [A, B])
	deepStrictEqual(selection.excludeUnicodeRange.value, 'U+43')
})

test('selects every glyph and Essentials when the first font opens', () => {
	const data = fontData({ codePoints: [A, B, C] })
	data.presets = [preset('Essentials', [A]), preset('Latin', [A, B])]
	using selection = new CharactersModel(signal<FontData | null>(data))

	selection.initialize()

	deepStrictEqual(selection.settings.value?.selectedPresets, ['Essentials', 'Latin'])
	deepStrictEqual([...selection.activeCodePoints.value], [A, B, C])
})

test('restores applicable selection after reopening the app in the same session', () => {
	const values = new Map<string, string>()
	const storage = {
		getItem(key: string) {
			return values.get(key) ?? null
		},
		setItem(key: string, value: string) {
			values.set(key, value)
		},
	}

	{
		using selection = new CharactersModel(
			signal<FontData | null>(fontData({ codePoints: [A, B, C] })),
		)
		using _session = syncStorage(
			storage,
			'typeline.selection-settings.v1',
			selection.settings,
			selection.applySettings,
			charactersCodec,
		)

		selection.reset()
		selection.toggleLanguage('en_Latn')
	}

	const currentFont = signal<FontData | null>(null)
	using selection = new CharactersModel(currentFont)
	using _session = syncStorage(
		storage,
		'typeline.selection-settings.v1',
		selection.settings,
		selection.applySettings,
		charactersCodec,
	)

	currentFont.value = fontData({ codePoints: [A, C], languageCodePoints: [A, C] })

	deepStrictEqual([...selection.selectedLanguages.value], ['en_Latn'])
	deepStrictEqual([...selection.activeCodePoints.value], [A, C])
})

test('updates language and preset coverage immediately when the font changes', () => {
	const currentFont = signal<FontData | null>(fontData({ codePoints: [A, B] }))
	using selection = new CharactersModel(currentFont)
	selection.reset()
	selection.togglePreset('Latin')
	deepStrictEqual([...selection.activeCodePoints.value], [A, B])

	currentFont.value = fontData({ codePoints: [C, D] })
	deepStrictEqual([...selection.activeCodePoints.value], [C, D])
	deepStrictEqual([...selection.activePresets.value], ['Latin'])

	selection.togglePreset('Latin')
	selection.toggleLanguage('en_Latn')
	currentFont.value = fontData({ codePoints: [B, C] })
	deepStrictEqual([...selection.activeCodePoints.value], [B, C])

	currentFont.value = null
	deepStrictEqual([...selection.activeCodePoints.value], [])
})

test('single and bulk glyph edits produce the same selection', () => {
	using single = new CharactersModel(signal<FontData | null>(fontData({ codePoints: [A, B, C] })))
	using bulk = new CharactersModel(signal<FontData | null>(fontData({ codePoints: [A, B, C] })))

	single.reset()
	bulk.reset()

	single.toggleCodePoint(A)
	bulk.toggleCodePointsBatch(new Set([A]), true)
	single.toggleCodePoint(C)
	bulk.toggleCodePointsBatch(new Set([C]), true)

	deepStrictEqual([...single.activeCodePoints.value], [...bulk.activeCodePoints.value])
	deepStrictEqual(single.settings.value?.manualExcludes, bulk.settings.value?.manualExcludes)

	single.toggleCodePoint(B)
	bulk.toggleCodePointsBatch(new Set([B]), true)

	deepStrictEqual([...single.activeCodePoints.value], [...bulk.activeCodePoints.value])
	deepStrictEqual(single.settings.value?.manualIncludes, bulk.settings.value?.manualIncludes)
	deepStrictEqual(single.settings.value?.manualExcludes, bulk.settings.value?.manualExcludes)
})

test('reenabling a preset clears its manual overrides while preserving other glyph choices', () => {
	using selection = new CharactersModel(
		signal<FontData | null>(fontData({ codePoints: [A, B, C, D], presetCodePoints: [A, B] })),
	)

	selection.reset()
	selection.togglePreset('Latin')
	selection.toggleCodePoint(A)
	selection.toggleCodePoint(B)
	selection.toggleCodePoint(B)
	selection.toggleCodePoint(C)
	selection.toggleCodePoint(D)
	selection.toggleCodePoint(D)
	selection.togglePreset('Latin')

	deepStrictEqual([...selection.activeCodePoints.value], [B, C])

	selection.togglePreset('Latin')

	deepStrictEqual([...selection.activeCodePoints.value], [A, B, C])
	deepStrictEqual(selection.settings.value?.manualIncludes, 'U+43')
	deepStrictEqual(selection.settings.value?.manualExcludes, 'U+44')
})
