import { computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import { trackEvent } from '@/common/lib/analytics'
import {
	cancelTransform,
	getFontTransformer,
	type SubsetOptions,
	type VariationAxes,
} from '@/modules/engine'

import { failureCodeFromError, isWorkerTermination, type FailureReporter } from './failure'

type GeneratorState =
	| { status: 'idle' }
	| { status: 'generating'; requestId: number; previousResult: Uint8Array | null }
	| { status: 'ready'; result: Uint8Array }

function resultOf(state: GeneratorState): Uint8Array | null {
	switch (state.status) {
		case 'ready':
			return state.result
		case 'generating':
			return state.previousResult
		default:
			return null
	}
}

type RunningGeneratorState = Extract<GeneratorState, { status: 'generating' }>

function isCurrentGeneration(
	state: GeneratorState,
	requestId: number,
): state is RunningGeneratorState {
	return state.status === 'generating' && state.requestId === requestId
}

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

	const state = signal<GeneratorState>({ status: 'idle' })
	const isGenerating = computed(() => state.value.status === 'generating')
	const result = computed(() => resultOf(state.value))

	const sourceSize = computed(() => source.value?.byteLength ?? 0)
	const resultSize = computed(() => result.value?.byteLength ?? 0)

	let nextRequestId = 0

	function isCurrent(requestId: number) {
		return isCurrentGeneration(state.peek(), requestId)
	}

	function startGeneration(requestId: number) {
		state.value = {
			previousResult: resultOf(state.peek()),
			requestId,
			status: 'generating',
		}
	}

	function completeGeneration(requestId: number, result: Uint8Array) {
		if (!isCurrent(requestId)) return
		state.value = { result, status: 'ready' }
	}

	function failGeneration(requestId: number) {
		if (!isCurrent(requestId)) return
		state.value = { status: 'idle' }
	}

	function finishCancellation(requestId: number) {
		const current = state.peek()
		if (!isCurrentGeneration(current, requestId)) return

		state.value = current.previousResult
			? { result: current.previousResult, status: 'ready' }
			: { status: 'idle' }
	}

	function cancelGeneration(requestId: number) {
		if (!isCurrent(requestId)) return

		cancel()
		finishCancellation(requestId)
	}

	function resetGeneration() {
		const current = state.peek()
		if (current.status === 'generating') cancel()
		state.value = { status: 'idle' }
	}

	effect(() => {
		const selectedCodePoints = codePoints.value
		const droppedFeatures = dropFeatures.value
		const selectedAxes = variationAxes.value
		const buffer = source.value

		if (!buffer || selectedCodePoints.size === 0) {
			resetGeneration()
			return
		}

		const requestId = ++nextRequestId
		const startedAt = Date.now()
		startGeneration(requestId)
		clearFailure?.()

		void (async () => {
			try {
				const engine = await resolveTransformer()
				if (!isCurrent(requestId)) return

				const resultBuffer = await engine.processFile(buffer.slice(0), [...selectedCodePoints], {
					dropFeatures: droppedFeatures,
					variationAxes: selectedAxes,
				})
				if (!isCurrent(requestId)) return

				completeGeneration(requestId, resultBuffer)
				trackEvent('subset-generated', {
					droppedFeatures: droppedFeatures.length,
					durationMs: Date.now() - startedAt,
					inputBytes: buffer.byteLength,
					outputBytes: resultBuffer.byteLength,
					selectedAxes: Object.keys(selectedAxes).length,
					selectedCharacters: selectedCodePoints.size,
				})
			} catch (error: unknown) {
				if (!isCurrent(requestId)) return

				if (isWorkerTermination(error)) {
					finishCancellation(requestId)
					return
				}

				const failure = failureCodeFromError(error, 'subsetting')
				failGeneration(requestId)
				reportFailure?.(failure, error, {
					droppedFeatures: droppedFeatures.length,
					durationMs: Date.now() - startedAt,
					inputBytes: buffer.byteLength,
					operation: 'subset-generation',
					selectedAxes: Object.keys(selectedAxes).length,
					selectedCharacters: selectedCodePoints.size,
					stage: 'font-transform',
				})
			}
		})()

		return () => {
			cancelGeneration(requestId)
		}
	})

	return {
		isGenerating,
		result,
		resultSize,
		sourceSize,

		reset() {
			resetGeneration()
		},
	}
})
