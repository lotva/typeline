import { useCallback, useEffect, useRef } from 'preact/hooks'

interface Options {
	step?: number
	onStart?: (event: PointerEvent) => boolean | void
	onPoint: (clientX: number, clientY: number) => void
	onEnd?: () => void
}

function getScrollTop(target: EventTarget | null): number {
	if (target instanceof Element) return target.scrollTop
	return window.scrollY
}

export function usePointerPath({ step = 10, onStart, onPoint, onEnd }: Options) {
	const stateRef = useRef({
		isDragging: false,
		lastClient: { x: 0, y: 0 },
	})
	const scrollRef = useRef<{ target: EventTarget | null; top: number }>({
		target: null,
		top: 0,
	})
	const activeHandlersRef = useRef<{
		move: ((event: PointerEvent) => void) | null
		scroll: ((event: Event) => void) | null
	}>({ move: null, scroll: null })

	const onPointRef = useRef(onPoint)
	const onEndRef = useRef(onEnd)
	const onStartRef = useRef(onStart)

	onPointRef.current = onPoint
	onEndRef.current = onEnd
	onStartRef.current = onStart

	const stopDrag = useCallback(() => {
		const state = stateRef.current
		if (!state.isDragging) return

		state.isDragging = false

		const handlers = activeHandlersRef.current
		if (handlers.move) window.removeEventListener('pointermove', handlers.move)
		window.removeEventListener('pointerup', stopDrag)
		window.removeEventListener('pointercancel', stopDrag)
		if (handlers.scroll) window.removeEventListener('scroll', handlers.scroll, true)
		activeHandlersRef.current = { move: null, scroll: null }

		onEndRef.current?.()
	}, [])

	const handlePointerMove = useCallback(
		(event: PointerEvent) => {
			const state = stateRef.current
			if (!state.isDragging) return
			if (event.buttons === 0) {
				stopDrag()
				return
			}

			const currentX = event.clientX
			const currentY = event.clientY

			const previousX = state.lastClient.x
			const previousY = state.lastClient.y

			const distance = Math.hypot(currentX - previousX, currentY - previousY)
			const steps = Math.max(1, Math.floor(distance / step))

			for (let i = 1; i <= steps; i++) {
				const t = i / steps
				onPointRef.current(
					previousX + (currentX - previousX) * t,
					previousY + (currentY - previousY) * t,
				)
			}

			state.lastClient = { x: currentX, y: currentY }
		},
		[step, stopDrag],
	)

	const handleScroll = useCallback(
		(event: Event) => {
			const state = stateRef.current
			if (!state.isDragging) return

			const current = getScrollTop(event.target)
			const sameTarget = event.target === scrollRef.current.target
			const delta = sameTarget ? current - scrollRef.current.top : 0
			scrollRef.current = { target: event.target, top: current }

			const { x, y } = state.lastClient

			const span = Math.abs(delta)
			const dir = delta > 0 ? -1 : 1
			const steps = Math.max(1, Math.floor(span / step))

			for (let i = 0; i <= steps; i++) {
				const offset = (span * i) / steps
				onPointRef.current(x, y + dir * offset)
			}
		},
		[step],
	)

	const onPointerDown = useCallback(
		(event: PointerEvent) => {
			if (event.button !== 0) return
			if (event.pointerType === 'touch') return

			if (onStartRef.current) {
				const shouldContinue = onStartRef.current(event)
				if (shouldContinue === false) return
			}

			const state = stateRef.current

			state.isDragging = true
			state.lastClient = { x: event.clientX, y: event.clientY }
			scrollRef.current = { target: null, top: 0 }

			const handlers = { move: handlePointerMove, scroll: handleScroll }
			activeHandlersRef.current = handlers

			window.addEventListener('pointermove', handlers.move, { passive: true })
			window.addEventListener('pointerup', stopDrag)
			window.addEventListener('pointercancel', stopDrag)
			window.addEventListener('scroll', handlers.scroll, { capture: true, passive: true })
		},
		[handlePointerMove, stopDrag, handleScroll],
	)

	useEffect(() => {
		return stopDrag
	}, [stopDrag])

	return { onPointerDown }
}
