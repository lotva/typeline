import { batch } from '@preact/signals'
import { useCallback, useEffect, useRef } from 'preact/hooks'

import { selectionStore } from '@/modules/root/model/workspace'

import { usePointerPath } from './usePointerPath'

const DRAGGED_CLASS = '_dragged'
const IS_DRAGGING_CLASS = '_is-dragging'

export function useSelectionDrag() {
	const lastAnchorRef = useRef<number | null>(null)
	const isDraggingRef = useRef(false)
	const rootElementRef = useRef<HTMLElement | null>(null)

	const context = useRef({
		targetMode: false,
		pendingChanges: new Set<number>(),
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
					const min = Math.min(startIndex, endIndex)
					const max = Math.max(startIndex, endIndex)
					const batchSet = new Set<number>()
					for (let i = min; i <= max; i++) {
						const cp = elementsArr[i].getAttribute('data-cp')
						if (cp) batchSet.add(Number(cp))
					}
					selectionStore.toggleCodePointsBatch(batchSet, targetMode)
					return false
				}
			}

			lastAnchorRef.current = codePoint

			const ctx = context.current
			ctx.targetMode = targetMode
			ctx.pendingChanges = new Set([codePoint])
			ctx.domUpdates = new Set()

			if (targetMode) {
				button.classList.add(DRAGGED_CLASS)
			} else {
				button.classList.remove(DRAGGED_CLASS)
			}

			rootElementRef.current = container
			container.classList.add(IS_DRAGGING_CLASS)

			isDraggingRef.current = true
		},

		onPoint: (pageX, pageY) => {
			const ctx = context.current
			const root = rootElementRef.current
			if (!root) return

			const clientX = pageX - window.scrollX
			const clientY = pageY - window.scrollY

			const el = document.elementFromPoint(clientX, clientY)
			if (!el || !root.contains(el)) return

			const button = el.closest('[data-cp]')
			if (!(button instanceof HTMLElement)) return

			const codePointAttr = button.getAttribute('data-cp')
			if (!codePointAttr) return
			const codePoint = Number(codePointAttr)

			if (!ctx.pendingChanges.has(codePoint)) {
				const isInitiallyOn = button.getAttribute('aria-pressed') === 'true'
				if (isInitiallyOn !== ctx.targetMode) {
					ctx.pendingChanges.add(codePoint)
					ctx.domUpdates.add(button)
				}
			}

			if (ctx.domUpdates.size > 0 && !ctx.rafId) {
				ctx.rafId = requestAnimationFrame(() => {
					if (ctx.targetMode) {
						for (const node of ctx.domUpdates) node.classList.add(DRAGGED_CLASS)
					} else {
						for (const node of ctx.domUpdates) node.classList.remove(DRAGGED_CLASS)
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

			for (const node of ctx.domUpdates) {
				node.classList.remove(DRAGGED_CLASS)
			}
			ctx.domUpdates.clear()

			if (rootElementRef.current) {
				rootElementRef.current.classList.remove(IS_DRAGGING_CLASS)
				rootElementRef.current = null
			}

			if (ctx.pendingChanges.size > 0) {
				batch(() => {
					selectionStore.toggleCodePointsBatch(ctx.pendingChanges, ctx.targetMode)
				})
				ctx.pendingChanges.clear()
			}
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
			if (ctx.rafId) cancelAnimationFrame(ctx.rafId)

			if (rootElementRef.current) {
				rootElementRef.current.classList.remove(IS_DRAGGING_CLASS)
			}
		}
	}, [])

	return { onPointerDown, onKeyDown }
}
