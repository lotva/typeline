import { useCallback, useEffect, useRef } from 'preact/hooks'

import { selectionStore } from '@/modules/root/model/workspace'

import { usePointerPath } from './usePointerPath'

interface CardCache {
	codePoint: number
	element: HTMLElement
	isInitiallyOn: boolean
	left: number
	right: number
	top: number
	bottom: number
}

export function useSelectionDrag() {
	const lastAnchorRef = useRef<number | null>(null)
	const isDraggingRef = useRef(false)

	const context = useRef({
		targetMode: false,
		pendingChanges: new Set<number>(),
		codePointMap: new Map<number, CardCache>(),
		spatialGrid: new Map<string, CardCache[]>(),
		bucketSize: 120,
		domUpdates: new Set<HTMLElement>(),
		rafId: 0,
	})

	const { onPointerDown } = usePointerPath({
		step: 20,
		onStart: (event) => {
			const target = event.target
			if (!(target instanceof HTMLElement)) return false

			const button = target.closest('[data-cp]')
			if (!(button instanceof HTMLElement)) return false

			event.preventDefault()

			const codePointAttr = button.getAttribute('data-cp')
			if (!codePointAttr) return false
			const codePoint = Number(codePointAttr)

			const isCurrentlyOn = button.getAttribute('aria-pressed') === 'true'
			const targetMode = !isCurrentlyOn

			const container = event.currentTarget
			if (!(container instanceof HTMLElement)) return false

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

					selectionStore.toggleCodePointsBatch(batch, targetMode)
					return false
				}
			}

			lastAnchorRef.current = codePoint

			const ctx = context.current
			ctx.targetMode = targetMode
			ctx.pendingChanges = new Set([codePoint])
			ctx.domUpdates = new Set()
			ctx.codePointMap.clear()
			ctx.spatialGrid.clear()

			const elements = container.querySelectorAll('[data-cp]')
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

				ctx.codePointMap.set(currentCodePoint, card)

				const startBucketX = Math.floor(card.left / ctx.bucketSize)
				const endBucketX = Math.floor(card.right / ctx.bucketSize)
				const startBucketY = Math.floor(card.top / ctx.bucketSize)
				const endBucketY = Math.floor(card.bottom / ctx.bucketSize)

				for (let bx = startBucketX; bx <= endBucketX; bx++) {
					for (let by = startBucketY; by <= endBucketY; by++) {
						const bucketKey = `${bx},${by}`
						if (!ctx.spatialGrid.has(bucketKey)) {
							ctx.spatialGrid.set(bucketKey, [])
						}
						ctx.spatialGrid.get(bucketKey)!.push(card)
					}
				}
			}

			button.setAttribute('aria-pressed', String(targetMode))
			isDraggingRef.current = true
		},

		onPoint: (x, y) => {
			const ctx = context.current
			const bucketX = Math.floor(x / ctx.bucketSize)
			const bucketY = Math.floor(y / ctx.bucketSize)
			const bucketKey = `${bucketX},${bucketY}`

			const bucketCells = ctx.spatialGrid.get(bucketKey)
			if (!bucketCells) return

			for (let j = 0; j < bucketCells.length; j++) {
				const card = bucketCells[j]

				if (x >= card.left && x <= card.right && y >= card.top && y <= card.bottom) {
					if (!ctx.pendingChanges.has(card.codePoint)) {
						if (card.isInitiallyOn !== ctx.targetMode) {
							ctx.pendingChanges.add(card.codePoint)
							ctx.domUpdates.add(card.element)
						}
					}
					break
				}
			}

			if (ctx.domUpdates.size > 0 && !ctx.rafId) {
				ctx.rafId = requestAnimationFrame(() => {
					for (const element of ctx.domUpdates) {
						element.setAttribute('aria-pressed', String(ctx.targetMode))
					}
					ctx.domUpdates.clear()
					ctx.rafId = 0
				})
			}
		},

		onEnd: () => {
			isDraggingRef.current = false

			const ctx = context.current

			if (ctx.rafId) {
				cancelAnimationFrame(ctx.rafId)
				ctx.rafId = 0
			}
			ctx.domUpdates.clear()

			if (ctx.pendingChanges.size > 0) {
				selectionStore.toggleCodePointsBatch(ctx.pendingChanges, ctx.targetMode)
				ctx.pendingChanges.clear()
			}

			ctx.codePointMap.clear()
			ctx.spatialGrid.clear()
		},
	})

	const onKeyDown = useCallback((event: KeyboardEvent) => {
		if (isDraggingRef.current) return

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

		selectionStore.toggleCodePointsBatch(new Set([codePoint]), !currentState)
		button.setAttribute('aria-pressed', String(!currentState))
	}, [])

	useEffect(() => {
		const ctx = context.current

		return () => {
			if (ctx.rafId) {
				cancelAnimationFrame(ctx.rafId)
			}
		}
	}, [])

	return { onPointerDown, onKeyDown }
}
