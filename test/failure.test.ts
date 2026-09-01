import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import { failureCodeFromError } from '../src/modules/root/model/failure'

test('recognizes unsupported fonts after worker transfer', () => {
	const workerError = new Error('Unsupported font: missing-os2')
	workerError.name = 'UnsupportedFontError'

	deepStrictEqual(failureCodeFromError(workerError, 'font-processing'), 'unsupported-font-tables')

	const coincidental = new Error('Unsupported font: missing-os2')
	deepStrictEqual(failureCodeFromError(coincidental, 'font-processing'), 'font-processing')
})
