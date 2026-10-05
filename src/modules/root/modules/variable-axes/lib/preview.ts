import { clamp } from '@/common/lib/clamp'

import type { Axis, AxisSelection, AxisSelections } from './types'

import { formatAxisValue } from './selection'

function variationSettings(
	axes: Axis[],
	selections: AxisSelections,
	valueForAxis: (axis: Axis, selection: AxisSelection) => number,
) {
	return axes
		.map((axis) => {
			const selection = selections[axis.tag]
			return selection ? `${JSON.stringify(axis.tag)} ${valueForAxis(axis, selection)}` : null
		})
		.filter(Boolean)
		.join(', ')
}

export function previewVariationSettings(
	axes: Axis[],
	selections: AxisSelections,
	activeTag: string,
	activeValue: number,
) {
	return variationSettings(axes, selections, (axis, selection) =>
		axis.tag === activeTag ? activeValue : clamp(axis.default, selection.min, selection.max),
	)
}

export function previewRangeVariationSettings(
	axes: Axis[],
	selections: AxisSelections,
	position: number,
) {
	return variationSettings(axes, selections, (axis, selection) => {
		const value = selection.min + ((selection.max - selection.min) * position) / 100
		return clamp(Number(formatAxisValue(axis, value)), selection.min, selection.max)
	})
}
