import { computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import {
	cancelTransform,
	getFontTransformer,
	type SubsetOptions,
	type VariationAxes,
} from '@/modules/engine'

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
		options?: SubsetOptions,
	): Promise<Uint8Array>
}

export type GeneratorDeps = {
	cancelTransform?: () => void
	clearFailure?: () => void
	getFontTransformer?: () => Promise<FontTransformerPort>
	reportFailure?: FailureReporter
}

type GeneratorInputs = {
	codePoints: ReadonlySignal<ReadonlySet<number>>
	dropFeatures: ReadonlySignal<string[]>
	source: ReadonlySignal<ArrayBuffer | null>
	variationAxes: ReadonlySignal<VariationAxes>
}

type GeneratorArgs = [GeneratorInputs, GeneratorDeps?]

export const GeneratorModel = createModel<GeneratorStore, GeneratorArgs>((inputs, deps = {}) => {
	const { source, codePoints, dropFeatures, variationAxes } = inputs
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
		const selectedCodePoints = codePoints.value
		const droppedFeatures = dropFeatures.value
		const selectedAxes = variationAxes.value
		const buffer = source.value

		if (!buffer || selectedCodePoints.size === 0) {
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

				const resultBuffer = await engine.processFile(buffer.slice(0), [...selectedCodePoints], {
					dropFeatures: droppedFeatures,
					variationAxes: selectedAxes,
				})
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
