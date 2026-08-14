import { computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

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
	[ReadonlySignal<ArrayBuffer | null>, ReadonlySignal<ReadonlySet<number>>]
>((source, activeCodePoints) => {
	const isGenerating = signal(false)
	const result = signal<Uint8Array | null>(null)

	const sourceSize = computed(() => source.value?.byteLength ?? 0)
	const resultSize = computed(() => result.value?.byteLength ?? 0)

	let genVersion = 0

	effect(() => {
		const codePoints = activeCodePoints.value
		const buffer = source.value

		if (!buffer || codePoints.size === 0) {
			if (isGenerating.peek()) cancelTransform()

			result.value = null
			isGenerating.value = false
			return
		}

		if (isGenerating.peek()) cancelTransform()

		const v = ++genVersion
		isGenerating.value = true

		void (async () => {
			try {
				const engine = await getFontTransformer()
				if (v !== genVersion) return

				const resultBuffer = await engine.processFile(buffer.slice(0), [...codePoints])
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
		})()

		return () => {
			if (v !== genVersion) return

			genVersion++
			if (isGenerating.peek()) cancelTransform()
			isGenerating.value = false
		}
	})

	return {
		isGenerating,
		result,
		resultSize,
		sourceSize,

		reset() {
			if (isGenerating.value) cancelTransform()

			genVersion++
			result.value = null
			isGenerating.value = false
		},
	}
})
