import { clamp } from '@/common/lib/clamp'

export interface SliderBounds {
	max: number
	min: number
	step: number
}

export function snap(raw: number, { max, min, step }: SliderBounds) {
	if (!Number.isFinite(raw)) return min

	const clamped = clamp(raw, min, max)
	if (clamped === min || clamped === max) return clamped

	const snapped = Number((Math.round((clamped - min) / step) * step + min).toFixed(6))
	return clamp(snapped, min, max)
}

export function snapWithin(raw: number, lower: number, upper: number, bounds: SliderBounds) {
	return clamp(snap(raw, bounds), lower, upper)
}

export function boundsOf(
	values: number[],
	index: number,
	{ max, min }: SliderBounds,
): [number, number] {
	return [
		index === 0 ? min : values[index - 1],
		index === values.length - 1 ? max : values[index + 1],
	]
}

export function setAt(values: number[], index: number, raw: number, bounds: SliderBounds) {
	if (!Number.isFinite(raw)) return null

	const [lower, upper] = boundsOf(values, index, bounds)
	const next = snapWithin(raw, lower, upper, bounds)

	return {
		next,
		values: values.map((current, currentIndex) => (currentIndex === index ? next : current)),
	}
}
