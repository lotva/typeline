import { batch, computed, createModel, signal, type ReadonlySignal } from '@preact/signals'

import type { FontMeta, NamedInstance, VariationAxes } from '@/modules/engine'

import { clamp } from '@/common/lib/clamp'

import type { AxisSelection, AxisSelections } from '../lib/types'

import { isSingleValue } from '../lib/selection'

export type { AxisSelection, AxisSelections } from '../lib/types'

export interface VariationStore {
	activeInstance: ReadonlySignal<number | null>
	instances: ReadonlySignal<NamedInstance[]>
	selections: ReadonlySignal<AxisSelections>
	subsetAxes: ReadonlySignal<VariationAxes>
	initialize(axes: FontMeta['variableAxes'], instances?: NamedInstance[]): void
	toggleInstance(index: number): void
	setRange(tag: string, range: [number, number]): void
	setPinned(tag: string, pinned: boolean): void
}

export const VariationModel = createModel<VariationStore>(() => {
	const axes = signal<FontMeta['variableAxes']>([])
	const instances = signal<NamedInstance[]>([])
	const selections = signal<AxisSelections>({})

	const activeInstance = computed(() => {
		const index = instances.value.findIndex((instance) =>
			axes.value.every((axis) => {
				const sel = selections.value[axis.tag]
				const target = clamp(instance.coordinates[axis.tag] ?? axis.default, axis.min, axis.max)
				return sel?.min === target && sel.max === target
			}),
		)

		return index === -1 ? null : index
	})

	// Signals compare by ===, so a string key keeps `subsetAxes` identity stable
	// until the effective limits actually change.
	const subsetAxesKey = computed(() => {
		const result: VariationAxes = {}
		const selectedAxes = selections.value

		for (const axis of axes.value) {
			const selected = selectedAxes[axis.tag]
			if (!selected) continue

			if (isSingleValue(selected)) {
				result[axis.tag] = selected.min
			} else if (selected.min !== axis.min || selected.max !== axis.max) {
				result[axis.tag] = {
					default: clamp(axis.default, selected.min, selected.max),
					max: selected.max,
					min: selected.min,
				}
			}
		}

		return JSON.stringify(result)
	})

	const subsetAxes = computed((): VariationAxes => JSON.parse(subsetAxesKey.value))

	function patch(tag: string, next: AxisSelection) {
		selections.value = { ...selections.peek(), [tag]: next }
	}

	return {
		activeInstance,
		instances,
		selections,
		subsetAxes,

		initialize(nextAxes, nextInstances = []) {
			batch(() => {
				axes.value = nextAxes
				instances.value = withDefaultInstance(nextAxes, nextInstances)
				selections.value = fullAxisRanges(nextAxes)
			})
		},

		toggleInstance(index) {
			const instance = instances.peek()[index]
			if (!instance) return

			if (activeInstance.peek() === index) {
				selections.value = fullAxisRanges(axes.peek())
				return
			}

			selections.value = Object.fromEntries(
				axes.peek().map((axis) => {
					const value = clamp(instance.coordinates[axis.tag] ?? axis.default, axis.min, axis.max)

					return [axis.tag, { max: value, min: value, pinned: true, restore: [axis.min, axis.max] }]
				}),
			)
		},

		setPinned(tag, pinned) {
			const axis = axes.peek().find((item) => item.tag === tag)
			const current = selections.peek()[tag]
			if (!axis || !current || current.pinned === pinned) return

			const value = clamp(axis.default, axis.min, axis.max)

			patch(
				tag,
				pinned
					? {
							max: value,
							min: value,
							pinned: true,
							restore: [current.min, current.max],
						}
					: {
							max: current.restore?.[1] ?? axis.max,
							min: current.restore?.[0] ?? axis.min,
							pinned: false,
						},
			)
		},

		setRange(tag, [min, max]) {
			const axis = axes.peek().find((item) => item.tag === tag)
			const current = selections.peek()[tag]
			if (!axis || !current) return

			const lower = clamp(min, axis.min, axis.max)
			const upper = current.pinned ? lower : clamp(max, lower, axis.max)

			if (current.min === lower && current.max === upper) return

			patch(
				tag,
				current.pinned
					? { max: lower, min: lower, pinned: true, restore: current.restore }
					: { max: upper, min: lower, pinned: false },
			)
		},
	}
})

function fullAxisRanges(axes: FontMeta['variableAxes']): AxisSelections {
	return Object.fromEntries(
		axes.map((axis) => [axis.tag, { max: axis.max, min: axis.min, pinned: false }]),
	)
}

function matchesAxisDefaults(instance: NamedInstance, axes: FontMeta['variableAxes']) {
	return axes.every((axis) => {
		const value = clamp(instance.coordinates[axis.tag] ?? axis.default, axis.min, axis.max)
		return value === axis.default
	})
}

function withDefaultInstance(
	axes: FontMeta['variableAxes'],
	instances: NamedInstance[],
): NamedInstance[] {
	if (axes.length === 0 || instances.some((instance) => matchesAxisDefaults(instance, axes))) {
		return instances
	}

	return [
		{
			coordinates: Object.fromEntries(axes.map((axis) => [axis.tag, axis.default])),
			name: 'Default',
		},
		...instances,
	]
}
