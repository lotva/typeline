import type { NamedInstance, VariationAxes } from '@/modules/engine'

import { clamp } from '@/common/lib/clamp'

import type { Axis, AxisSelection, AxisSelections } from './types'

function isSingleValue(selection: AxisSelection) {
	return selection.min === selection.max
}

export function axisLabel(axis: Axis) {
	return (axis.name || axis.tag).replace(/^Parametric\s+/i, '')
}

export function formatAxisValue(value: number) {
	return String(Number(value.toFixed(6)))
}

export function formatAxisSelection(axis: Axis, selection: AxisSelection) {
	const name = axisLabel(axis)

	return isSingleValue(selection)
		? `${name}: ${formatAxisValue(selection.min)}`
		: `${name}: ${formatAxisValue(selection.min)}…${formatAxisValue(selection.max)}`
}

export function resolveAxisSelection(
	axis: Axis,
	preference?: Pick<AxisSelection, 'min' | 'max' | 'pinned' | 'restore'>,
): AxisSelection {
	if (!preference) return { max: axis.max, min: axis.min, pinned: false }

	const min = clamp(preference.min, axis.min, axis.max)
	const restore = preference.restore ?? [axis.min, axis.max]

	return {
		max: preference.pinned ? min : clamp(preference.max, min, axis.max),
		min,
		pinned: preference.pinned,
		...(preference.pinned
			? {
					restore,
				}
			: {}),
	}
}

export function axisSubsetLimits(
	axis: Axis,
	selection: AxisSelection,
): VariationAxes[string] | undefined {
	if (isSingleValue(selection)) return selection.min
	if (selection.min === axis.min && selection.max === axis.max) return undefined

	return {
		default: clamp(axis.default, selection.min, selection.max),
		max: selection.max,
		min: selection.min,
	}
}

export function matchesInstance(axes: Axis[], selections: AxisSelections, instance: NamedInstance) {
	return axes.every((axis) => {
		const selection = selections[axis.tag]
		const target = clamp(instance.coordinates[axis.tag] ?? axis.default, axis.min, axis.max)

		return selection?.min === target && selection.max === target
	})
}
