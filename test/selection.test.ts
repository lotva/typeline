import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontData } from '../src/modules/corpus/types'

import { SelectionModel } from '../src/modules/root/model/selection'

const fontDataFixture: FontData = {
	glyphGroups: [
		{
			glyphs: [
				{
					category: null,
					char: 'A',
					codePoint: 0x41,
					script: null,
					subCategory: null,
					unicode: 'U+41',
				},
			],
			label: 'Latin',
		},
	],
	presets: [],
	scriptGroups: [],
}

test('keeps the previous active set when unicode-range input is invalid', () => {
	using selection = new SelectionModel(signal<FontData | null>(fontDataFixture))

	selection.reset()
	selection.setUnicodeRange('U+41')

	deepStrictEqual(selection.unicodeRange.value, 'U+41')
	deepStrictEqual(selection.activeCodePoints.value.has(0x41), true)

	selection.setUnicodeRange('U+ZZ')

	deepStrictEqual(selection.unicodeRange.value, 'U+ZZ')
	deepStrictEqual(selection.activeCodePoints.value.has(0x41), true)
	deepStrictEqual(selection.activeCodePoints.value.size, 1)
})
