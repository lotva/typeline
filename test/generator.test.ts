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

test('keeps download unavailable when subsetting fails', async () => {
	const failures: FailureCode[] = []
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))

	let call = 0
	let resolveFirst: ((value: Uint8Array) => void) | undefined
	let rejectSecond: ((error: Error) => void) | undefined

	let reported!: () => void
	const reportedGate = new Promise<void>((resolve) => {
		reported = resolve
	})

	using generator = new GeneratorModel(source, codePoints, {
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
	})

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

test('does not show an error when obsolete generation is cancelled', async () => {
	const failures: FailureCode[] = []
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))

	let rejectProcess: ((error: Error) => void) | undefined
	const processGate = new Promise<Uint8Array>((_resolve, reject) => {
		rejectProcess = reject
	})

	using generator = new GeneratorModel(source, codePoints, {
		cancelTransform() {},
		clearFailure() {},
		getFontTransformer: async () => ({
			processFile: async () => processGate,
		}),
		reportFailure(code) {
			failures.push(code)
		},
	})

	await waitFor(() => rejectProcess !== undefined)
	deepStrictEqual(generator.isGenerating.value, true)

	rejectProcess?.(new Error('Worker was terminated'))
	await waitFor(() => !generator.isGenerating.value)

	deepStrictEqual(failures, [])
})
