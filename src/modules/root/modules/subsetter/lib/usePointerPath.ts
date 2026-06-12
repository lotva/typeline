import { useCallback, useEffect, useRef } from 'preact/hooks'

interface Options {
	step?: number
	onStart?: (event: PointerEvent) => boolean | void
	onPoint: (x: number, y: number) => void
	onEnd?: () => void
}

export function usePointerPath({ step = 10, onStart, onPoint, onEnd }: Options) {
	const stateRef = useRef({
		isDragging: false,
		lastPosition: { x: 0, y: 0 },
	})

	const stopDrag = useCallback(() => {
		const state = stateRef.current
		if (!state.isDragging) return

		state.isDragging = false

		window.removeEventListener('pointermove', handlePointerMove)
		window.removeEventListener('pointerup', stopDrag)
		window.removeEventListener('pointercancel', stopDrag)

		onEnd?.()
	}, [onEnd])

	const handlePointerMove = useCallback(
		(event: PointerEvent) => {
			const state = stateRef.current
			if (!state.isDragging) return

			if (event.buttons === 0) {
				stopDrag()
				return
			}

			const currentX = event.pageX
			const currentY = event.pageY
			const previousX = state.lastPosition.x
			const previousY = state.lastPosition.y

			const distance = Math.hypot(currentX - previousX, currentY - previousY)

			const steps = Math.max(1, Math.floor(distance / step))
			for (let i = 1; i <= steps; i++) {
				const t = i / steps
				onPoint(previousX + (currentX - previousX) * t, previousY + (currentY - previousY) * t)
			}

			state.lastPosition = { x: currentX, y: currentY }
		},
		[onPoint, step, stopDrag],
	)

	const onPointerDown = useCallback(
		(event: PointerEvent) => {
			if (event.button !== 0) return

			if (onStart) {
				const shouldContinue = onStart(event)
				if (shouldContinue === false) return
			}

			stateRef.current.isDragging = true
			stateRef.current.lastPosition = { x: event.pageX, y: event.pageY }

			window.addEventListener('pointermove', handlePointerMove)
			window.addEventListener('pointerup', stopDrag)
			window.addEventListener('pointercancel', stopDrag)
		},
		[handlePointerMove, stopDrag, onStart],
	)

	useEffect(() => {
		return () => {
			window.removeEventListener('pointermove', handlePointerMove)
			window.removeEventListener('pointerup', stopDrag)
			window.removeEventListener('pointercancel', stopDrag)
		}
	}, [handlePointerMove, stopDrag])

	return { onPointerDown }
}
