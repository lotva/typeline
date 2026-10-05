import type { Axis, AxisSelection } from './types'

export function isSingleValue(selection: AxisSelection) {
	return selection.min === selection.max
}

export function axisLabel(axis: Axis) {
	return (axis.name || axis.tag).replace(/^Parametric\s+/i, '')
}

export function axisPrecision(axis: Axis) {
	return axis.tag === 'opsz' ? 1 : 0
}

export function formatAxisValue(axis: Axis, value: number) {
	return value.toFixed(axisPrecision(axis))
}

export function formatAxisSelection(axis: Axis, selection: AxisSelection) {
	const name = axisLabel(axis)

	return isSingleValue(selection)
		? `${name}: ${formatAxisValue(axis, selection.min)}`
		: `${name}: ${formatAxisValue(axis, selection.min)}…${formatAxisValue(axis, selection.max)}`
}
