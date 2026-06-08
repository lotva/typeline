import {
	createModel,
	effect,
	signal,
	type ReadonlySignal,
} from '@preact/signals'

import { cancelTransform, getFontTransformer } from '@/modules/engine'

export interface GeneratorStore {
	isGenerating: ReadonlySignal<boolean>
	processedFont: ReadonlySignal<Uint8Array | null>
	reset(): void
}

export const GeneratorModel = createModel<
	GeneratorStore,
	[ReadonlySignal<ArrayBuffer | null>, ReadonlySignal<Set<number>>]
>((fontBuffer, codePointsSubset) => {
	const isGenerating = signal(false)
	const processedFont = signal<Uint8Array | null>(null)

	let debounceTimer: ReturnType<typeof setTimeout> | null = null
	let genVersion = 0

	effect(() => {
		const cps = codePointsSubset.value
		const buf = fontBuffer.value

		if (!buf || cps.size === 0) {
			if (isGenerating.value) cancelTransform()

			processedFont.value = null
			isGenerating.value = false
			return
		}

		if (debounceTimer) clearTimeout(debounceTimer)

		debounceTimer = setTimeout(async () => {
			if (isGenerating.value) cancelTransform()

			const v = ++genVersion
			isGenerating.value = true

			try {
				const engine = await getFontTransformer()
				if (v !== genVersion) return

				const result = await engine.processFile(buf.slice(0), [...cps])
				if (v !== genVersion) return

				processedFont.value = result
			} catch (error: any) {
				const isTerminated = error?.message?.includes('terminated')

				if (v === genVersion && !isTerminated) {
					console.error('Subsetting error:', error)
				}
			} finally {
				if (v === genVersion) isGenerating.value = false
			}
		}, 200)

		return () => {
			if (debounceTimer) clearTimeout(debounceTimer)
		}
	})

	return {
		isGenerating,
		processedFont,

		reset() {
			if (isGenerating.value) cancelTransform()

			processedFont.value = null
			isGenerating.value = false
		},
	}
})
