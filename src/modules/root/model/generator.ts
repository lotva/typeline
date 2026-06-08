import {
	computed,
	createModel,
	effect,
	signal,
	type ReadonlySignal,
} from '@preact/signals'

import { cancelTransform, getFontTransformer } from '@/modules/engine'

export interface GeneratorStore {
	isGenerating: ReadonlySignal<boolean>
	result: ReadonlySignal<Uint8Array | null>

	sourceSize: ReadonlySignal<number>
	resultSize: ReadonlySignal<number>

	reset(): void
}

export const GeneratorModel = createModel<
	GeneratorStore,
	[ReadonlySignal<ArrayBuffer | null>, ReadonlySignal<Set<number>>]
>((source, activeCodePoints) => {
	const isGenerating = signal(false)
	const result = signal<Uint8Array | null>(null)

	const sourceSize = computed(() => source.value?.byteLength ?? 0)
	const resultSize = computed(() => result.value?.byteLength ?? 0)

	let debounceTimer: ReturnType<typeof setTimeout> | null = null
	let genVersion = 0

	effect(() => {
		const codePoints = activeCodePoints.value
		const buffer = source.value

		if (!buffer || codePoints.size === 0) {
			if (isGenerating.value) cancelTransform()

			result.value = null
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

				const resultBuffer = await engine.processFile(buffer.slice(0), [
					...codePoints,
				])
				if (v !== genVersion) return

				result.value = resultBuffer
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
		result,
		sourceSize,
		resultSize,

		reset() {
			if (isGenerating.value) cancelTransform()

			result.value = null
			isGenerating.value = false
		},
	}
})
