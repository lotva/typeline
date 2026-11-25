import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import { glyphCharactersFromCodePoints } from '../src/modules/engine/layout-features/examples/cmap-characters'

test('prefers letters, digits and a single dash when glyphs have Unicode aliases', () => {
	const glyphId = 1
	const aliases = new Set([0x20, 0x41, 0x42, 0x31, 0x2d, 0x2013, 0xa0, 0xe000])
	const cmap = { getGlyphId: (codePoint: number) => (aliases.has(codePoint) ? glyphId : 0) }
	const characters = glyphCharactersFromCodePoints(
		cmap,
		[0x20, 0xa0, 0xe000, 0x2013, 0x2d, 0x31, 0x42, 0x41],
	)

	deepStrictEqual(characters.get(glyphId), ['A', 'B', '1', '-'])
})

test('maps supplementary-plane code points through cmap', () => {
	const glyphId = 12
	const cmap = { getGlyphId: (codePoint: number) => (codePoint === 0x1f600 ? glyphId : 0) }
	const characters = glyphCharactersFromCodePoints(cmap, [0x1f600])

	deepStrictEqual(characters.get(glyphId), ['😀'])
})
