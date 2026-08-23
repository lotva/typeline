import { deepStrictEqual, rejects } from 'node:assert/strict'
import { test } from 'node:test'

import {
	convert,
	FONT_FORMATS,
	isUnsupportedFontError,
	UnsupportedFontError,
} from '../src/modules/engine/converter'

test('rejects macOS true flavor as unsupported-font', async () => {
	// 'true', legacy Mac TrueType signature
	const bytes = new Uint8Array([0x74, 0x72, 0x75, 0x65, 0, 0, 0, 0])

	await rejects(
		() => convert(bytes, FONT_FORMATS.SFNT),
		(error: unknown) => {
			deepStrictEqual(isUnsupportedFontError(error), true)
			if (!(error instanceof UnsupportedFontError)) return false
			deepStrictEqual(error.reason, 'mac-truetype')
			return true
		},
	)
})

test('rejects font collections as unsupported-font', async () => {
	// 'ttcf', TrueType/OpenType font collection
	const bytes = new Uint8Array([0x74, 0x74, 0x63, 0x66, 0, 0, 0, 0])

	await rejects(
		() => convert(bytes, FONT_FORMATS.SFNT),
		(error: unknown) => {
			deepStrictEqual(isUnsupportedFontError(error), true)
			if (!(error instanceof UnsupportedFontError)) return false
			deepStrictEqual(error.reason, 'font-collection')
			return true
		},
	)
})
