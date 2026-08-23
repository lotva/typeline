import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import { unsupportedFontError, type UnsupportedFontReason } from '../src/modules/engine/converter'
import { failureCodeFromError, type FailureCode } from '../src/modules/root/model/failure'

test('maps unsupported font reasons to user-facing categories', () => {
	const cases: [UnsupportedFontReason, FailureCode][] = [
		['font-collection', 'unsupported-font-collection'],
		['mac-truetype', 'unsupported-font-legacy'],
		['missing-os2', 'unsupported-font-tables'],
		['empty-cmap', 'unsupported-font-cmap'],
	]

	for (const [reason, expected] of cases) {
		deepStrictEqual(failureCodeFromError(unsupportedFontError(reason), 'font-processing'), expected)
	}
})

test('reads unsupported font reasons from worker-serialized errors', () => {
	const workerError = new Error('Unsupported font: missing-os2')
	workerError.name = 'UnsupportedFontError'

	deepStrictEqual(failureCodeFromError(workerError, 'font-processing'), 'unsupported-font-tables')

	const coincidental = new Error('Unsupported font: missing-os2')
	deepStrictEqual(failureCodeFromError(coincidental, 'font-processing'), 'font-processing')
})
