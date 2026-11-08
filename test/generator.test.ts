import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FailureCode } from '../src/modules/root/model/failure'

import { GeneratorModel } from '../src/modules/root/model/generator'

function waitFor(predicate: () => boolean) {
	return new Promise<void>((resolve) => {
		const tick = () => {
			if (predicate()) resolve()
			else queueMicrotask(tick)
		}
		tick()
	})
}

test('removes the previous download when rebuilding fails', async () => {
	const failures: FailureCode[] = []
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))
	const dropFeatures = signal<string[]>([])

	let call = 0
	let resolveFirst: ((value: Uint8Array) => void) | undefined
	let rejectSecond: ((error: Error) => void) | undefined

	let reported!: () => void
	const reportedGate = new Promise<void>((resolve) => {
		reported = resolve
	})

	using generator = new GeneratorModel(
		{ codePoints, dropFeatures, source, variationAxes: signal({}) },
		{
			cancelTransform() {},
			clearFailure() {},
			getFontTransformer: async () => ({
				processFile: async () => {
					call += 1
					if (call === 1) {
						return await new Promise<Uint8Array>((resolve) => {
							resolveFirst = resolve
						})
					}

					return await new Promise<Uint8Array>((_resolve, reject) => {
						rejectSecond = reject
					})
				},
			}),
			reportFailure(code) {
				failures.push(code)
				reported()
			},
		},
	)

	await waitFor(() => resolveFirst !== undefined)
	resolveFirst?.(new Uint8Array([1, 2, 3]))
	await waitFor(() => generator.result.value !== null)

	deepStrictEqual([...generator.result.value!], [1, 2, 3])

	codePoints.value = new Set([0x42])
	await waitFor(() => rejectSecond !== undefined)

	rejectSecond?.(new Error('HarfBuzz: Subsetting failed'))
	await reportedGate
	await waitFor(() => !generator.isGenerating.value)

	deepStrictEqual(failures, ['subsetting'])
	deepStrictEqual(generator.result.value, null)
})

test('keeps the latest subset when selection changes during generation', async () => {
	const failures: FailureCode[] = []
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))
	const dropFeatures = signal<string[]>([])

	const pending: Array<{
		codePoints: number[]
		reject(error: Error): void
		resolve(result: Uint8Array): void
	}> = []

	using generator = new GeneratorModel(
		{ codePoints, dropFeatures, source, variationAxes: signal({}) },
		{
			cancelTransform() {},
			clearFailure() {},
			getFontTransformer: async () => ({
				processFile: async (_buffer, nextCodePoints) =>
					await new Promise<Uint8Array>((resolve, reject) => {
						pending.push({ codePoints: nextCodePoints, reject, resolve })
					}),
			}),
			reportFailure(code) {
				failures.push(code)
			},
		},
	)
	await waitFor(() => pending.length === 1)
	deepStrictEqual(generator.isGenerating.value, true)

	codePoints.value = new Set([0x42])
	await waitFor(() => pending.length === 2)

	pending[0].reject(new Error('Worker was terminated'))
	pending[1].resolve(new Uint8Array([0x42]))
	await waitFor(() => generator.result.value !== null)

	deepStrictEqual(
		pending.map((process) => process.codePoints),
		[[0x41], [0x42]],
	)
	deepStrictEqual([...generator.result.value!], [0x42])
	deepStrictEqual(failures, [])
})

test('keeps the previous result when the worker terminates during a rebuild', async () => {
	const failures: FailureCode[] = []
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))
	let calls = 0
	let rejectSecond: ((error: Error) => void) | undefined

	using generator = new GeneratorModel(
		{ codePoints, dropFeatures: signal<string[]>([]), source, variationAxes: signal({}) },
		{
			getFontTransformer: async () => ({
				processFile: async () => {
					calls += 1
					if (calls === 1) return new Uint8Array([1])

					return await new Promise<Uint8Array>((_resolve, reject) => {
						rejectSecond = reject
					})
				},
			}),
			reportFailure(code) {
				failures.push(code)
			},
		},
	)

	await waitFor(() => generator.result.value !== null)
	codePoints.value = new Set([0x42])
	await waitFor(() => rejectSecond !== undefined)
	rejectSecond?.(new Error('Worker was terminated'))
	await waitFor(() => !generator.isGenerating.value)

	deepStrictEqual([...generator.result.value!], [1])
	deepStrictEqual(failures, [])
})

test('reset cancels a running generation and ignores its eventual result', async () => {
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))
	let resolvePending: ((result: Uint8Array) => void) | undefined
	let cancellations = 0

	using generator = new GeneratorModel(
		{ codePoints, dropFeatures: signal<string[]>([]), source, variationAxes: signal({}) },
		{
			cancelTransform() {
				cancellations += 1
			},
			getFontTransformer: async () => ({
				processFile: async () =>
					await new Promise<Uint8Array>((resolve) => {
						resolvePending = resolve
					}),
			}),
		},
	)

	await waitFor(() => resolvePending !== undefined)
	generator.reset()
	resolvePending?.(new Uint8Array([1]))
	await new Promise((resolve) => setTimeout(resolve, 0))

	deepStrictEqual(cancellations, 1)
	deepStrictEqual(generator.isGenerating.value, false)
	deepStrictEqual(generator.result.value, null)
})

test('passes deselected layout features to the font subsetter', async () => {
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))
	const dropFeatures = signal(['salt'])
	let options: { dropFeatures?: string[] } | undefined

	using generator = new GeneratorModel(
		{ codePoints, dropFeatures, source, variationAxes: signal({}) },
		{
			getFontTransformer: async () => ({
				processFile: async (_buffer, _nextCodePoints, nextOptions) => {
					options = nextOptions
					return new Uint8Array([1])
				},
			}),
		},
	)

	await waitFor(() => options !== undefined)
	await waitFor(() => generator.result.value !== null)
	deepStrictEqual([...generator.result.value!], [1])
	deepStrictEqual(options?.dropFeatures, ['salt'])
})
