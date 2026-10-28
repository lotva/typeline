import { useCallback, useEffect, useRef } from 'preact/hooks'

interface Options {
	step?: number
	onStart?: (event: PointerEvent) => boolean | void
	onPoint: (clientX: number, clientY: number) => void
	onEnd?: () => void
	onCancel?: () => void
}

function getScrollTop(target: EventTarget): number {
	if (target instanceof Element) return target.scrollTop

	return window.scrollY
}

function getScrollTarget(target: EventTarget): EventTarget {
	return target instanceof Element ? target : document
}

function getScrollTargets(target: EventTarget | null): Set<EventTarget> {
	const targets = new Set<EventTarget>([document])
	if (document.scrollingElement) targets.add(document.scrollingElement)

	for (
		let element = target instanceof Element ? target : null;
		element;
		element = element.parentElement
	) {
		targets.add(element)
	}

	return targets
}

export function usePointerPath({ step = 10, onStart, onPoint, onEnd, onCancel }: Options) {
	const stateRef = useRef({
		isDragging: false,
		lastClientX: 0,
		lastClientY: 0,
		pointerId: null as number | null,
	})
	const scrollPositionsRef = useRef<WeakMap<EventTarget, number>>(new WeakMap())
	const stepRef = useRef(step)
	stepRef.current = step

	const onPointRef = useRef(onPoint)
	const onEndRef = useRef(onEnd)
	const onCancelRef = useRef(onCancel)
	const onStartRef = useRef(onStart)

	onPointRef.current = onPoint
	onEndRef.current = onEnd
	onCancelRef.current = onCancel
	onStartRef.current = onStart

	const stopDragRef = useRef<(cancelled: boolean) => void>(() => {})

	const handlePointerMove = useCallback((event: PointerEvent) => {
		const state = stateRef.current
		if (!state.isDragging || event.pointerId !== state.pointerId) return

		if (event.buttons === 0) {
			stopDragRef.current(false)
			return
		}

		const currentX = event.clientX
		const currentY = event.clientY

		const previousX = state.lastClientX
		const previousY = state.lastClientY
		const distance = Math.hypot(currentX - previousX, currentY - previousY)

		if (distance > 0) {
			const currentStep =
				Number.isFinite(stepRef.current) && stepRef.current > 0 ? stepRef.current : 1
			const steps = Math.max(1, Math.ceil(distance / currentStep))

			for (let i = 1; i <= steps; i++) {
				const t = i / steps
				onPointRef.current(
					previousX + (currentX - previousX) * t,
					previousY + (currentY - previousY) * t,
				)
			}
		}

		state.lastClientX = currentX
		state.lastClientY = currentY
	}, [])

	const handlePointerUp = useCallback((event: PointerEvent) => {
		if (event.pointerId !== stateRef.current.pointerId) return
		stopDragRef.current(false)
	}, [])

	const handlePointerCancel = useCallback((event: PointerEvent) => {
		if (event.pointerId !== stateRef.current.pointerId) return
		stopDragRef.current(true)
	}, [])

	const handleScroll = useCallback((event: Event) => {
		const state = stateRef.current
		const target = event.target
		if (!state.isDragging || !target) return

		const scrollTarget = getScrollTarget(target)
		const current = getScrollTop(scrollTarget)
		const previous = scrollPositionsRef.current.get(scrollTarget)
		scrollPositionsRef.current.set(scrollTarget, current)
		if (previous === undefined) return

		const delta = current - previous
		if (delta === 0) return

		const { lastClientX: x, lastClientY: y } = state
		const viewportHeight = window.innerHeight
		const viewportWidth = window.innerWidth
		if (x < 0 || x >= viewportWidth || viewportHeight <= 0) return

		const nextY = y - delta
		const minY = Math.max(0, Math.min(y, nextY))
		const maxY = Math.min(viewportHeight - 1, Math.max(y, nextY))
		if (minY > maxY) return

		const pathStart = y > nextY ? Math.min(y, maxY) : Math.max(y, minY)
		const pathEnd = y > nextY ? minY : maxY

		const distance = Math.abs(pathEnd - pathStart)
		const currentStep =
			Number.isFinite(stepRef.current) && stepRef.current > 0 ? stepRef.current : 1
		const steps = Math.max(1, Math.ceil(distance / currentStep))

		for (let i = 0; i <= steps; i++) {
			const t = i / steps
			onPointRef.current(x, pathStart + (pathEnd - pathStart) * t)
		}
	}, [])

	const stopDrag = useCallback(
		(cancelled: boolean) => {
			const state = stateRef.current
			if (!state.isDragging) return

			state.isDragging = false
			state.pointerId = null

			window.removeEventListener('pointermove', handlePointerMove)
			window.removeEventListener('pointerup', handlePointerUp)
			window.removeEventListener('pointercancel', handlePointerCancel)
			window.removeEventListener('scroll', handleScroll, true)

			if (cancelled) onCancelRef.current?.()
			else onEndRef.current?.()
		},
		[handlePointerMove, handlePointerUp, handlePointerCancel, handleScroll],
	)

	stopDragRef.current = stopDrag

	const onPointerDown = useCallback(
		(event: PointerEvent) => {
			const state = stateRef.current
			if (state.isDragging) return
			if (event.button !== 0 || event.pointerType === 'touch') return

			if (onStartRef.current?.(event) === false) return

			state.isDragging = true
			state.pointerId = event.pointerId
			state.lastClientX = event.clientX
			state.lastClientY = event.clientY

			const scrollPositions = new WeakMap<EventTarget, number>()

			for (const target of getScrollTargets(event.target)) {
				scrollPositions.set(target, getScrollTop(target))
			}
			scrollPositionsRef.current = scrollPositions

			window.addEventListener('pointermove', handlePointerMove, { passive: true })
			window.addEventListener('pointerup', handlePointerUp)
			window.addEventListener('pointercancel', handlePointerCancel)
			window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
		},
		[handlePointerMove, handlePointerUp, handlePointerCancel, handleScroll],
	)

	useEffect(() => {
		return () => stopDrag(true)
	}, [stopDrag])

	return { onPointerDown }
}
