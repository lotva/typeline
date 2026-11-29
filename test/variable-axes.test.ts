import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { getFontMeta } from '../src/modules/engine/analyzer'
import { subsetFont } from '../src/modules/engine/transformer'
import { GeneratorModel } from '../src/modules/root/model/generator'
import { VariationModel } from '../src/modules/root/modules/variable-axes'
import {
	axisStep,
	retainedAxisRangePercent,
} from '../src/modules/root/modules/variable-axes/lib/effective'
import { previewRangeVariationSettings } from '../src/modules/root/modules/variable-axes/lib/preview'
import { formatAxisValue } from '../src/modules/root/modules/variable-axes/lib/selection'
import { waitFor } from './helpers/wait-for.ts'

const PUBLIC_DIR = new URL('../public/', import.meta.url)

const weight = { default: 400, max: 900, min: 100, name: 'Weight', tag: 'wght' }
const instances = [
	{ coordinates: { wght: 100 }, name: 'Thin' },
	{ coordinates: { wght: 400 }, name: 'Regular' },
	{ coordinates: { wght: 700 }, name: 'Bold' },
]

test('axis preferences survive absent axes and clamp without losing the saved range', () => {
	using variation = new VariationModel()
	variation.initialize([weight])
	variation.setRange('wght', [200, 800])
	variation.initialize([])
	variation.initialize([{ ...weight, max: 700, min: 300 }])
	deepStrictEqual(variation.subsetAxes.value, {})
	variation.initialize([weight])
	deepStrictEqual(variation.subsetAxes.value, { wght: { default: 400, max: 800, min: 200 } })
})

test('unpinning on a narrower font preserves the wider saved range', () => {
	using variation = new VariationModel()
	variation.initialize([weight])
	variation.setRange('wght', [200, 800])
	variation.initialize([{ ...weight, max: 700, min: 300 }])
	variation.setPinned('wght', true)
	variation.setPinned('wght', false)
	variation.initialize([weight])

	deepStrictEqual(variation.subsetAxes.value, { wght: { default: 400, max: 800, min: 200 } })
})

test('pinning an axis at its default value does not rerun subsetting', async () => {
	const source = signal<ArrayBuffer | null>(new ArrayBuffer(8))
	const codePoints = signal<ReadonlySet<number>>(new Set([0x41]))
	let subsetRuns = 0

	using variation = new VariationModel()
	variation.initialize([weight])
	using generator = new GeneratorModel(
		{
			codePoints,
			dropFeatures: signal<string[]>([]),
			source,
			variationAxes: variation.subsetAxes,
		},
		{
			cancelTransform() {},
			getFontTransformer: async () => ({
				processFile: async () => {
					subsetRuns++
					return new Uint8Array([subsetRuns])
				},
			}),
		},
	)

	await waitFor(() => subsetRuns === 1, 'the initial subset')
	variation.setRange('wght', [400, 400])
	await waitFor(() => subsetRuns === 2, 'the subset at the default axis value')

	variation.setPinned('wght', true)
	await new Promise((resolve) => setTimeout(resolve, 0))

	deepStrictEqual(subsetRuns, 2)
})

async function withPublicFetch<T>(run: () => Promise<T>): Promise<T> {
	const originalFetch = globalThis.fetch
	globalThis.fetch = async (input) => {
		const url =
			typeof input === 'string'
				? input
				: input instanceof URL
					? input.pathname
					: new URL(input.url).pathname
		const path = url.replace(/^\//, '')
		return new Response(await readFile(new URL(path, PUBLIC_DIR)))
	}
	try {
		return await run()
	} finally {
		globalThis.fetch = originalFetch
	}
}

test('applies selected variable-axis bounds to the downloaded font', async () => {
	const original = new Uint8Array(await readFile(new URL('martian-mono.woff2', PUBLIC_DIR)))
	await withPublicFetch(async () => {
		const meta = await getFontMeta(original)
		using variation = new VariationModel()
		variation.initialize(meta.variableAxes)
		variation.setRange('wght', [500, 600])

		const bounded = await subsetFont(original, [0x41, 0x42], {
			variationAxes: variation.subsetAxes.value,
		})
		const boundedMeta = await getFontMeta(bounded)
		deepStrictEqual(
			boundedMeta.variableAxes.map(({ min, max }) => [min, max]),
			[[500, 600]],
		)
		deepStrictEqual(boundedMeta.codePoints.includes(0x41), true)

		variation.setRange('wght', [550, 550])
		deepStrictEqual(variation.subsetAxes.value.wght, 550)
		variation.setPinned('wght', true)
		const pinned = await subsetFont(original, [0x41], {
			variationAxes: variation.subsetAxes.value,
		})
		const pinnedMeta = await getFontMeta(pinned)
		deepStrictEqual(pinnedMeta.isVariable, false)
	})
})

test('pinning sets the axis default and unpinning restores the range', () => {
	using variation = new VariationModel()
	variation.initialize([weight])

	variation.setRange('wght', [300, 700])
	variation.setPinned('wght', true)
	deepStrictEqual(variation.selections.value.wght?.min, 400)
	deepStrictEqual(variation.selections.value.wght?.max, 400)
	deepStrictEqual(variation.selections.value.wght?.pinned, true)
	deepStrictEqual(variation.subsetAxes.value, { wght: 400 })

	variation.setPinned('wght', false)
	deepStrictEqual(variation.selections.value.wght?.min, 300)
	deepStrictEqual(variation.selections.value.wght?.max, 700)
	deepStrictEqual(variation.selections.value.wght?.pinned, false)
	deepStrictEqual(variation.subsetAxes.value, {
		wght: { default: 400, max: 700, min: 300 },
	})
})

test('selects a named instance and restores the full range on unpin', () => {
	using variation = new VariationModel()
	variation.initialize([weight], instances)

	variation.toggleInstance(2)
	deepStrictEqual(variation.activeInstance.value, 2)
	deepStrictEqual(variation.subsetAxes.value, { wght: 700 })

	variation.setPinned('wght', false)
	deepStrictEqual(variation.selections.value.wght?.pinned, false)
	deepStrictEqual(variation.subsetAxes.value, {})
	deepStrictEqual(variation.activeInstance.value, null)
})

test('manual axis change clears the active named instance', () => {
	using variation = new VariationModel()
	variation.initialize([weight], instances)

	variation.toggleInstance(2)
	deepStrictEqual(variation.activeInstance.value, 2)

	variation.setRange('wght', [555, 555])
	deepStrictEqual(variation.activeInstance.value, null)
	deepStrictEqual(variation.subsetAxes.value, { wght: 555 })

	variation.toggleInstance(1)
	variation.toggleInstance(1)
	deepStrictEqual(variation.activeInstance.value, null)
	deepStrictEqual(variation.subsetAxes.value, {})
})

test('adds a Default instance from axis defaults when none match', () => {
	using variation = new VariationModel()
	variation.initialize([weight], [{ coordinates: { wght: 700 }, name: 'Bold' }])

	deepStrictEqual(variation.instances.value, [
		{ coordinates: { wght: 400 }, name: 'Default' },
		{ coordinates: { wght: 700 }, name: 'Bold' },
	])

	variation.toggleInstance(0)
	deepStrictEqual(variation.activeInstance.value, 0)
	deepStrictEqual(variation.subsetAxes.value, { wght: 400 })
})

test('does not duplicate Default when a named instance already matches', () => {
	using variation = new VariationModel()
	variation.initialize([weight], instances)

	deepStrictEqual(
		variation.instances.value.map((instance) => instance.name),
		['Thin', 'Regular', 'Bold'],
	)
})

test('reports the average proportion of each axis range retained', () => {
	const width = { default: 100, max: 125, min: 75, name: 'Width', tag: 'wdth' }
	const selections = {
		wdth: { max: 125, min: 75, pinned: false },
		wght: { max: 700, min: 300, pinned: false },
	}

	deepStrictEqual(retainedAxisRangePercent([weight, width], selections), 75)
	deepStrictEqual(
		retainedAxisRangePercent([weight], {
			wght: { max: 400, min: 400, pinned: true },
		}),
		0,
	)
	deepStrictEqual(retainedAxisRangePercent([], {}), null)
})

test('combined preview moves each free axis while keeping pinned axes fixed', () => {
	const width = { default: 100, max: 125, min: 75, name: 'Width', tag: 'wdth' }
	const opticalSize = { default: 14, max: 30, min: 12, name: 'Optical size', tag: 'opsz' }
	const axes = [weight, width, opticalSize]
	const selections = {
		opsz: { max: 30, min: 12, pinned: false },
		wdth: { max: 100, min: 100, pinned: true },
		wght: { max: 700, min: 300, pinned: false },
	}

	deepStrictEqual(
		previewRangeVariationSettings(axes, selections, 0),
		'"wght" 300, "wdth" 100, "opsz" 12',
	)
	deepStrictEqual(
		previewRangeVariationSettings(axes, selections, 50),
		'"wght" 500, "wdth" 100, "opsz" 21',
	)
	deepStrictEqual(
		previewRangeVariationSettings(axes, selections, 100),
		'"wght" 700, "wdth" 100, "opsz" 30',
	)
	deepStrictEqual(formatAxisValue(14), '14')
	deepStrictEqual(formatAxisValue(451.4), '451.4')
	deepStrictEqual(axisStep(opticalSize), 0.1)
})
