import { useRef } from 'preact/hooks'

import { clamp } from '@/common/lib/clamp'

import { boundsOf, setAt, snapWithin } from './math'

function useSliderTooltip(formatValue: (value: number) => string) {
	const tooltipRef = useRef<HTMLSpanElement>(null)

	function showTooltip(current: number, x: number) {
		const tooltip = tooltipRef.current
		if (!tooltip) return

		tooltip.textContent = formatValue(current)
		tooltip.style.setProperty('--tooltip-x', `${x}px`)
		tooltip.dataset.visible = ''
	}

	function hideTooltip() {
		if (tooltipRef.current) delete tooltipRef.current.dataset.visible
	}

	return { hideTooltip, showTooltip, tooltipRef }
}

export function useSliderController({
	disabled,
	formatValue,
	max,
	min,
	onChange,
	step,
	values,
}: {
	disabled: boolean
	formatValue(value: number): string
	max: number
	min: number
	onChange(values: number[]): void
	step: number
	values: number[]
}) {
	const bounds = { max, min, step }

	const trackRef = useRef<HTMLDivElement>(null)
	const dragging = useRef<number | null>(null)

	const { hideTooltip, showTooltip, tooltipRef } = useSliderTooltip(formatValue)

	const span = max - min || 1
	const positions = values.map((current) => ((current - min) / span) * 100)

	const lowerPosition = values.length > 1 ? positions[0] : 0
	const upperPosition = positions[positions.length - 1]

	function thumbBounds(index: number) {
		return boundsOf(values, index, bounds)
	}

	function setThumb(index: number, raw: number) {
		const result = setAt(values, index, raw, bounds)
		if (!result) return values[index]

		onChange(result.values)
		return result.next
	}

	function nearestThumb(position: number) {
		if (values.length === 1) return 0
		if (values[0] === values[1]) return position < positions[0] ? 0 : 1
		return Math.abs(position - positions[0]) <= Math.abs(position - positions[1]) ? 0 : 1
	}

	function showPointerTooltip(event: PointerEvent) {
		if (disabled || event.pointerType === 'touch') return

		const rect = trackRef.current?.getBoundingClientRect()
		if (!rect?.width) return

		const x = clamp(event.clientX - rect.left, 0, rect.width)
		const index = dragging.current
		const [lower, upper] = index === null ? [min, max] : thumbBounds(index)
		const next = snapWithin(min + (x / rect.width) * span, lower, upper, bounds)

		showTooltip(next, x)
	}

	function showFocusedTooltip(current: number) {
		const width = trackRef.current?.getBoundingClientRect().width ?? 0
		showTooltip(current, ((current - min) / span) * width)
	}

	function updateFromPointer(event: PointerEvent, index: number) {
		const rect = trackRef.current?.getBoundingClientRect()
		if (!rect?.width) return

		setThumb(index, min + ((event.clientX - rect.left) / rect.width) * span)
	}

	function onPointerDown(event: PointerEvent) {
		if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return

		const track = trackRef.current
		const rect = track?.getBoundingClientRect()
		if (!track || !rect?.width) return

		const position = ((event.clientX - rect.left) / rect.width) * 100
		const index = nearestThumb(position)

		dragging.current = index
		track.setPointerCapture(event.pointerId)
		track.dataset.dragging = ''

		updateFromPointer(event, index)
		showPointerTooltip(event)

		event.preventDefault()
	}

	function onPointerMove(event: PointerEvent) {
		showPointerTooltip(event)
		if (dragging.current !== null) updateFromPointer(event, dragging.current)
	}

	function onPointerLeave() {
		if (dragging.current === null) hideTooltip()
	}

	function endDrag(event: PointerEvent) {
		dragging.current = null

		const track = trackRef.current
		if (track) {
			delete track.dataset.dragging
			if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId)
		}

		const rect = track?.getBoundingClientRect()
		if (
			!rect ||
			event.pointerType === 'touch' ||
			event.clientX < rect.left ||
			event.clientX > rect.right ||
			event.clientY < rect.top ||
			event.clientY > rect.bottom
		) {
			hideTooltip()
		}
	}

	function cancelDrag(event: PointerEvent) {
		endDrag(event)
		hideTooltip()
	}

	function onInput(index: number, raw: number, focusVisible: boolean) {
		const next = setThumb(index, raw)
		if (focusVisible) showFocusedTooltip(next)
	}

	function onFocus(index: number, focusVisible: boolean) {
		if (focusVisible) showFocusedTooltip(values[index])
	}

	return {
		boundsOf: thumbBounds,
		hideTooltip,
		lowerPosition,
		onFocus,
		onInput,
		tooltipRef,
		trackHandlers: {
			onPointerCancel: cancelDrag,
			onPointerDown,
			onPointerEnter: showPointerTooltip,
			onPointerLeave,
			onPointerMove,
			onPointerUp: endDrag,
		},
		trackRef,
		upperPosition,
	}
}
