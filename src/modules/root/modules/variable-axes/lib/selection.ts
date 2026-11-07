import type { Axis, AxisSelection } from './types'

export function isSingleValue(selection: AxisSelection) {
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
