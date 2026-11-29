import { computed, createModel, signal, type ReadonlySignal } from '@preact/signals'

import type { FontMeta, NamedInstance, VariationAxes } from '@/modules/engine'

import { clamp } from '@/common/lib/clamp'
import { isFiniteNumber, isRecord } from '@/common/lib/guards'
import { jsonCodec } from '@/common/lib/storage-codec'

import type { AxisSelection, AxisSelections } from '../lib/types'

import { withDefaultInstance } from '../lib/instances'
import { axisSubsetLimits, matchesInstance, resolveAxisSelection } from '../lib/selection'

export type VariationSettings = Record<
	string,
	{ min: number; max: number; pinned: boolean; restore?: readonly [number, number] }
>

function isRange(value: unknown): value is readonly [number, number] {
	if (!Array.isArray(value) || value.length !== 2) return false

	const [min, max]: unknown[] = value

	return isFiniteNumber(min) && isFiniteNumber(max) && min <= max
}

function isVariationSettings(value: unknown): value is VariationSettings {
	return (
		isRecord(value) &&
		Object.values(value).every((axis) => {
			if (!isRecord(axis)) return false
			if (
				!isFiniteNumber(axis.min) ||
				!isFiniteNumber(axis.max) ||
				typeof axis.pinned !== 'boolean'
			) {
				return false
			}

			return axis.min <= axis.max && (axis.restore === undefined || isRange(axis.restore))
		})
	)
}

export const variationCodec = jsonCodec(isVariationSettings)

export interface VariationStore {
	settings: ReadonlySignal<VariationSettings>

	applySettings(settings: VariationSettings): void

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
	const settings = signal<VariationSettings>({})

	const axes = signal<FontMeta['variableAxes']>([])
	const instances = signal<NamedInstance[]>([])
	const selections = computed<AxisSelections>(() =>
		Object.fromEntries(
			axes.value.map((axis) => [axis.tag, resolveAxisSelection(axis, settings.value[axis.tag])]),
		),
	)

	const activeInstance = computed(() => {
		const index = instances.value.findIndex((instance) =>
			matchesInstance(axes.value, selections.value, instance),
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

			const limit = axisSubsetLimits(axis, selected)

			if (limit !== undefined) result[axis.tag] = limit
		}

		return JSON.stringify(result)
	})

	const subsetAxes = computed((): VariationAxes => JSON.parse(subsetAxesKey.value))

	function saveAxisSelection(tag: string, next: AxisSelection) {
		const axis = axes.value.find((item) => item.tag === tag)

		if (!axis) return

		const preferences = { ...settings.value }
		const fullRange = !next.pinned && next.min === axis.min && next.max === axis.max
		const previous = preferences[tag]
		const restore =
			previous?.pinned && previous.restore
				? previous.restore
				: previous
					? [previous.min, previous.max]
					: [axis.min, axis.max]
		const preservesWiderRange = restore[0] < axis.min || restore[1] > axis.max

		if (fullRange && preservesWiderRange) {
			preferences[tag] = {
				max: restore[1],
				min: restore[0],
				pinned: false,
			}
		} else if (fullRange) {
			delete preferences[tag]
		} else {
			preferences[tag] = {
				max: next.max,
				min: next.min,
				pinned: next.pinned,
				...(next.pinned ? { restore: next.restore ?? [axis.min, axis.max] } : {}),
			}
		}

		settings.value = preferences
	}

	return {
		activeInstance,

		applySettings(next) {
			settings.value = next
		},

		instances,
		selections,
		settings,
		subsetAxes,

		initialize(nextAxes, nextInstances = []) {
			axes.value = nextAxes
			instances.value = withDefaultInstance(nextAxes, nextInstances)
		},

		toggleInstance(index) {
			const instance = instances.value[index]

			if (!instance) return

			const clear = activeInstance.value === index

			for (const axis of axes.value) {
				const value = clamp(instance.coordinates[axis.tag] ?? axis.default, axis.min, axis.max)
				const preference = settings.value[axis.tag]
				const restore: readonly [number, number] =
					preference?.pinned && preference.restore
						? preference.restore
						: preference
							? [preference.min, preference.max]
							: [axis.min, axis.max]

				saveAxisSelection(
					axis.tag,
					clear
						? { max: axis.max, min: axis.min, pinned: false }
						: { max: value, min: value, pinned: true, restore },
				)
			}
		},

		setPinned(tag, pinned) {
			const axis = axes.value.find((item) => item.tag === tag)
			const current = selections.value[tag]

			if (!axis || !current || current.pinned === pinned) return

			const value = clamp(axis.default, axis.min, axis.max)
			const preference = settings.value[tag]
			const restore: readonly [number, number] = preference
				? [preference.min, preference.max]
				: [current.min, current.max]

			saveAxisSelection(
				tag,
				pinned
					? {
							max: value,
							min: value,
							pinned: true,
							restore,
						}
					: {
							max: current.restore?.[1] ?? axis.max,
							min: current.restore?.[0] ?? axis.min,
							pinned: false,
						},
			)
		},

		setRange(tag, [min, max]) {
			const axis = axes.value.find((item) => item.tag === tag)
			const current = selections.value[tag]

			if (!axis || !current) return

			const lower = clamp(min, axis.min, axis.max)
			const upper = current.pinned ? lower : clamp(max, lower, axis.max)

			if (current.min === lower && current.max === upper) return

			saveAxisSelection(
				tag,
				current.pinned
					? { max: lower, min: lower, pinned: true, restore: current.restore }
					: { max: upper, min: lower, pinned: false },
			)
		},
	}
})
