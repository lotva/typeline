import { computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import { cancelTransform, getFontTransformer } from '@/modules/engine'

import { failureCodeFromError, isWorkerTermination, type FailureReporter } from './failure'

export interface GeneratorStore {
	isGenerating: ReadonlySignal<boolean>
	result: ReadonlySignal<Uint8Array | null>

	sourceSize: ReadonlySignal<number>
	resultSize: ReadonlySignal<number>

	reset(): void
}

export type FontTransformerPort = {
	processFile(
		originalFontBuffer: ArrayBuffer | Uint8Array,
		codePoints: number[],
	): Promise<Uint8Array>
}

export type GeneratorDeps = {
	cancelTransform?: () => void
	clearFailure?: () => void
	getFontTransformer?: () => Promise<FontTransformerPort>
	reportFailure?: FailureReporter
}

export const GeneratorModel = createModel<
	GeneratorStore,
	[ReadonlySignal<ArrayBuffer | null>, ReadonlySignal<ReadonlySet<number>>, GeneratorDeps?]
>((source, activeCodePoints, deps = {}) => {
	const resolveTransformer = deps.getFontTransformer ?? getFontTransformer
	const cancel = deps.cancelTransform ?? cancelTransform
	const reportFailure = deps.reportFailure
	const clearFailure = deps.clearFailure

	const isGenerating = signal(false)
	const result = signal<Uint8Array | null>(null)

	const sourceSize = computed(() => source.value?.byteLength ?? 0)
	const resultSize = computed(() => result.value?.byteLength ?? 0)

	let genVersion = 0

	effect(() => {
		const codePoints = activeCodePoints.value
		const buffer = source.value

		if (!buffer || codePoints.size === 0) {
			if (isGenerating.peek()) cancel()

			result.value = null
			isGenerating.value = false
			return
		}

		if (isGenerating.peek()) cancel()

		const v = ++genVersion
		isGenerating.value = true
		clearFailure?.()

		void (async () => {
			try {
				const engine = await resolveTransformer()
				if (v !== genVersion) return

				const resultBuffer = await engine.processFile(buffer.slice(0), [...codePoints])
				if (v !== genVersion) return

				result.value = resultBuffer
			} catch (error: unknown) {
				if (v === genVersion && !isWorkerTermination(error)) {
					result.value = null
					reportFailure?.(failureCodeFromError(error, 'subsetting'), error)
				}
			} finally {
				if (v === genVersion) isGenerating.value = false
			}
		})()

		return () => {
			if (v !== genVersion) return

			genVersion++
			if (isGenerating.peek()) cancel()
			isGenerating.value = false
		}
	})

	return {
		isGenerating,
		result,
		resultSize,
		sourceSize,

		reset() {
			if (isGenerating.value) cancel()

			genVersion++
			result.value = null
			isGenerating.value = false
		},
	}
})
