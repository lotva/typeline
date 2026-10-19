import type { FontMeta, VariationAxes } from '@/modules/engine'

import { clamp } from '@/common/lib/clamp'

import type { Axis, AxisSelections } from './types'

export function findAxis(meta: FontMeta, tag: string) {
	return meta.variableAxes.find((item) => item.tag.toLowerCase() === tag) ?? null
}

export function axisStep(axis: Axis) {
	if (axis.tag === 'wght') return 10
	if (axis.tag === 'wdth') return 5
	if (axis.tag === 'opsz') return 0.1
	return Number.isInteger(axis.min) && Number.isInteger(axis.max) ? 1 : 0.1
}

export function effectiveAxisBounds(meta: FontMeta, tag: string, limits: VariationAxes) {
	const axis = findAxis(meta, tag)
	if (!axis) return null

	const limit = limits[axis.tag]

	if (typeof limit === 'number') return [limit, limit] as const
	if (limit) return [limit.min, limit.max] as const

	return [axis.min, axis.max] as const
}

export function effectiveAxisDefault(axis: Axis, limits: VariationAxes) {
	const limit = limits[axis.tag]
	if (typeof limit === 'number') return limit

	return limit?.default ?? axis.default
}

export function retainedAxisRangePercent(axes: Axis[], selections: AxisSelections) {
	let retained = 0
	let count = 0

	for (const axis of axes) {
		const fullRange = axis.max - axis.min
		if (fullRange <= 0) continue

		const selection = selections[axis.tag]
		const selectedRange = (selection?.max ?? axis.max) - (selection?.min ?? axis.min)

		retained += clamp(selectedRange / fullRange, 0, 1)
		count++
	}

	return count > 0 ? Math.round((retained / count) * 100) : null
}
