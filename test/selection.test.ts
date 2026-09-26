import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontData, PresetNode } from '../src/modules/corpus/types'

import { syncSelectionSessionStorage } from '../src/modules/root/lib/useSelectionSessionStorage'
import { SelectionModel } from '../src/modules/root/model/selection'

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
	using selection = new SelectionModel(
		signal<FontData | null>(fontData({ codePoints: [A, B, C, D] })),
	)

	selection.reset()
	selection.togglePreset('Latin')
	selection.toggleCodePointsBatch(new Set([A, B, C]), false)

	selection.setUnicodeRange('ABC')
	deepStrictEqual([...selection.activeCodePoints.value], [D, A, B, C])

	selection.setUnicodeRange('')
	deepStrictEqual([...selection.activeCodePoints.value], [D])
})

test('keeps the previous selection while Unicode input is incomplete', () => {
	using selection = new SelectionModel(signal<FontData | null>(fontData({ codePoints: [A] })))

	selection.reset()
	selection.setUnicodeRange('U+41')
	selection.setUnicodeRange('U+ZZ')

	deepStrictEqual(selection.unicodeRange.value, 'U+ZZ')
	deepStrictEqual([...selection.activeCodePoints.value], [A])
})

test('selects every glyph and Essentials when the first font opens', () => {
	const data = fontData({ codePoints: [A, B, C] })
	data.presets = [preset('Essentials', [A]), preset('Latin', [A, B])]
	using selection = new SelectionModel(signal<FontData | null>(data))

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
		using selection = new SelectionModel(
			signal<FontData | null>(fontData({ codePoints: [A, B, C] })),
		)
		using _session = syncSelectionSessionStorage(selection, storage)

		selection.reset()
		selection.toggleLanguage('en_Latn')
	}

	const currentFont = signal<FontData | null>(null)
	using selection = new SelectionModel(currentFont)
	using _session = syncSelectionSessionStorage(selection, storage)

	currentFont.value = fontData({ codePoints: [A, C], languageCodePoints: [A, C] })

	deepStrictEqual([...selection.selectedLanguages.value], ['en_Latn'])
	deepStrictEqual([...selection.activeCodePoints.value], [A, C])
})
