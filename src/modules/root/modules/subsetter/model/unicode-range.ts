import { createModel, signal, type ReadonlySignal } from '@preact/signals'

import {
	isValidUnicodeRange,
	parseUnicodeRange,
	serializeUnicodeRange,
} from '../../../lib/unicode-range'

interface UnicodeRange {
	codePoints: ReadonlySignal<ReadonlySet<number>>
	text: ReadonlySignal<string>

	restore(value: string): void
	setText(value: string): void
	remove(removed: Iterable<number>): void
}

export const UnicodeRangeModel = createModel<UnicodeRange>(() => {
	const codePoints = signal<ReadonlySet<number>>(new Set())
	const text = signal('')

	return {
		codePoints,
		text,

		restore(value) {
			text.value = value
			codePoints.value = parseUnicodeRange(value)
		},

		setText(value) {
			const normalized = value.replace(/[\n\r\t]+/g, ' ')
			text.value = normalized

			if (isValidUnicodeRange(normalized)) codePoints.value = parseUnicodeRange(normalized)
		},

		remove(removed) {
			const next = new Set(codePoints.value)
			let changed = false

			for (const cp of removed) {
				if (next.delete(cp)) changed = true
			}

			if (!changed) return

			codePoints.value = next
			text.value = serializeUnicodeRange(next)
		},
	}
})
