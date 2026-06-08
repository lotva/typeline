import { workspaceStore } from '@/modules/root/model/workspace'
import { useCallback, useEffect, useRef } from 'preact/hooks'

interface CardCache {
	codePoint: number
	element: HTMLElement
	isInitiallyOn: boolean
	left: number
	right: number
	top: number
	bottom: number
}

export function useGlyphSelectionDrag() {
	const dragRef = useRef({
		isDragging: false,
		targetMode: false,
		pendingChanges: new Set<number>(),
		lastPosition: { x: 0, y: 0 },

		codePointMap: new Map<number, CardCache>(),

		spatialGrid: new Map<string, CardCache[]>(),
		bucketSize: 120,

		domUpdates: new Set<HTMLElement>(),
		rafId: 0,
	})

	const lastAnchorRef = useRef<number | null>(null)

	const stopDrag = useCallback(() => {
		const state = dragRef.current
		if (!state.isDragging) return

		state.isDragging = false

		if (state.rafId) {
			cancelAnimationFrame(state.rafId)
			state.rafId = 0
		}

		state.domUpdates.clear()

		if (state.pendingChanges.size > 0) {
			workspaceStore.selection.toggleGlyphsBatch(
				state.pendingChanges,
				state.targetMode,
			)
			state.pendingChanges.clear()
		}

		state.codePointMap.clear()
		state.spatialGrid.clear()

		window.removeEventListener('pointermove', handlePointerMove)
		window.removeEventListener('pointerup', stopDrag)
		window.removeEventListener('pointercancel', stopDrag)
	}, [])

	const handlePointerMove = useCallback(
		(event: PointerEvent) => {
			const state = dragRef.current
			if (!state.isDragging) return

			if (event.buttons === 0) {
				stopDrag()
				return
			}

			const currentX = event.pageX
			const currentY = event.pageY

			const checkGridCellAtCoordinates = (x: number, y: number) => {
				const bucketX = Math.floor(x / state.bucketSize)
				const bucketY = Math.floor(y / state.bucketSize)
				const bucketKey = `${bucketX},${bucketY}`

				const bucketCells = state.spatialGrid.get(bucketKey)
				if (!bucketCells) return

				for (let j = 0; j < bucketCells.length; j++) {
					const card = bucketCells[j]

					if (
						x >= card.left &&
						x <= card.right &&
						y >= card.top &&
						y <= card.bottom
					) {
						if (!state.pendingChanges.has(card.codePoint)) {
							if (card.isInitiallyOn !== state.targetMode) {
								state.pendingChanges.add(card.codePoint)
								state.domUpdates.add(card.element)
							}
						}
						break
					}
				}
			}

			checkGridCellAtCoordinates(currentX, currentY)

			const previousX = state.lastPosition.x
			const previousY = state.lastPosition.y
			const distance = Math.hypot(currentX - previousX, currentY - previousY)

			const minDistanceForInterpolation = 20
			if (distance >= minDistanceForInterpolation) {
				const stepInPixels = 20
				const stepsCount = Math.floor(distance / stepInPixels)

				for (let i = 1; i < stepsCount; i++) {
					const interpolationFactor = i / stepsCount
					const sampleX =
						previousX + (currentX - previousX) * interpolationFactor
					const sampleY =
						previousY + (currentY - previousY) * interpolationFactor

					checkGridCellAtCoordinates(sampleX, sampleY)
				}
			}

			if (state.domUpdates.size > 0 && !state.rafId) {
				state.rafId = requestAnimationFrame(() => {
					for (const element of state.domUpdates) {
						element.setAttribute('aria-pressed', String(state.targetMode))
					}
					state.domUpdates.clear()
					state.rafId = 0
				})
			}

			state.lastPosition = { x: currentX, y: currentY }
		},
		[stopDrag],
	)

	const handlePointerDown = useCallback(
		(event: PointerEvent) => {
			const target = event.target
			if (!(target instanceof HTMLElement)) return

			const button = target.closest('[data-cp]')
			if (!(button instanceof HTMLElement)) return

			if (event.button === 0) event.preventDefault()

			const codePointAttr = button.getAttribute('data-cp')
			if (!codePointAttr) return
			const codePoint = Number(codePointAttr)

			const isCurrentlyOn = button.getAttribute('aria-pressed') === 'true'
			const targetMode = !isCurrentlyOn

			const container = event.currentTarget
			if (!(container instanceof HTMLElement)) return

			if (event.shiftKey && lastAnchorRef.current !== null) {
				const elementsArr = Array.from(container.querySelectorAll('[data-cp]'))

				const startIndex = elementsArr.findIndex(
					(el) => el.getAttribute('data-cp') === String(lastAnchorRef.current),
				)
				const endIndex = elementsArr.findIndex(
					(el) => el.getAttribute('data-cp') === String(codePoint),
				)

				if (startIndex !== -1 && endIndex !== -1) {
					const minIndex = Math.min(startIndex, endIndex)
					const maxIndex = Math.max(startIndex, endIndex)

					const batch = new Set<number>()
					for (let i = minIndex; i <= maxIndex; i++) {
						const cpAttr = elementsArr[i].getAttribute('data-cp')
						if (cpAttr) batch.add(Number(cpAttr))
					}

					workspaceStore.selection.toggleGlyphsBatch(batch, targetMode)
					return
				}
			}

			lastAnchorRef.current = codePoint

			const elements = container.querySelectorAll('[data-cp]')

			const codePointMap = new Map<number, CardCache>()
			const spatialGrid = new Map<string, CardCache[]>()
			const bucketSize = dragRef.current.bucketSize

			const scrollX = window.scrollX
			const scrollY = window.scrollY

			for (const element of Array.from(elements)) {
				if (!(element instanceof HTMLElement)) continue

				const codePointAttrLocal = element.getAttribute('data-cp')
				if (!codePointAttrLocal) continue

				const currentCodePoint = Number(codePointAttrLocal)
				const rect = element.getBoundingClientRect()

				const card: CardCache = {
					codePoint: currentCodePoint,
					element,
					isInitiallyOn: element.getAttribute('aria-pressed') === 'true',
					left: rect.left + scrollX,
					right: rect.right + scrollX,
					top: rect.top + scrollY,
					bottom: rect.bottom + scrollY,
				}

				codePointMap.set(currentCodePoint, card)

				const startBucketX = Math.floor(card.left / bucketSize)
				const endBucketX = Math.floor(card.right / bucketSize)
				const startBucketY = Math.floor(card.top / bucketSize)
				const endBucketY = Math.floor(card.bottom / bucketSize)

				for (let bx = startBucketX; bx <= endBucketX; bx++) {
					for (let by = startBucketY; by <= endBucketY; by++) {
						const bucketKey = `${bx},${by}`
						if (!spatialGrid.has(bucketKey)) {
							spatialGrid.set(bucketKey, [])
						}
						spatialGrid.get(bucketKey)!.push(card)
					}
				}
			}

			dragRef.current = {
				isDragging: true,
				targetMode,
				pendingChanges: new Set([codePoint]),
				lastPosition: { x: event.pageX, y: event.pageY },
				codePointMap,
				spatialGrid,
				bucketSize,
				domUpdates: new Set(),
				rafId: 0,
			}

			button.setAttribute('aria-pressed', String(targetMode))

			window.addEventListener('pointermove', handlePointerMove)
			window.addEventListener('pointerup', stopDrag)
			window.addEventListener('pointercancel', stopDrag)
		},
		[handlePointerMove, stopDrag],
	)

	const handleKeyDown = useCallback((event: KeyboardEvent) => {
		if (dragRef.current.isDragging) return

		const target = event.target
		if (!(target instanceof HTMLElement)) return

		const button = target.closest('[data-cp]')
		if (!(button instanceof HTMLElement)) return

		const isActivation = event.code === 'Space' || event.code === 'Enter'
		if (!isActivation) return

		event.preventDefault()

		const codePointAttr = button.getAttribute('data-cp')
		if (!codePointAttr) return
		const codePoint = Number(codePointAttr)

		const currentState = button.getAttribute('aria-pressed') === 'true'

		lastAnchorRef.current = codePoint

		workspaceStore.selection.toggleGlyphsBatch(
			new Set([codePoint]),
			!currentState,
		)
		button.setAttribute('aria-pressed', String(!currentState))
	}, [])

	useEffect(() => {
		return () => {
			window.removeEventListener('pointermove', handlePointerMove)
			window.removeEventListener('pointerup', stopDrag)
			window.removeEventListener('pointercancel', stopDrag)

			const state = dragRef.current
			if (state.rafId) {
				cancelAnimationFrame(state.rafId)
				state.rafId = 0
			}
		}
	}, [handlePointerMove, stopDrag])

	return {
		handlePointerDown,
		handleKeyDown,
	}
}
