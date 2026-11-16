import { useCallback, useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'
import { usePointerPath } from '@/common/lib/usePointerPath'
import { selectionStore } from '@/modules/root/model/workspace'

import { HIGHLIGHTED_CLASS, IS_DRAGGING_CLASS } from '../config/constants'

export function useSelectionDrag({
	codePoints,
	indexByCodePoint,
}: {
	codePoints: readonly number[]
	indexByCodePoint: ReadonlyMap<number, number>
}) {
	const lastAnchorRef = useRef<number | null>(null)
	const isDraggingRef = useRef(false)
	const rootElementRef = useRef<HTMLElement | null>(null)

	const context = useRef({
		domUpdates: new Set<HTMLElement>(),
		pendingChanges: new Set<number>(),
		previousAnchor: null as number | null,
		rafId: 0,
		targetMode: false,
		touchedNodes: new Set<HTMLElement>(),
	})

	const finishDrag = useCallback((commit: boolean) => {
		isDraggingRef.current = false
		const ctx = context.current

		if (ctx.rafId) {
			cancelAnimationFrame(ctx.rafId)
			ctx.rafId = 0
		}

		for (const node of ctx.touchedNodes) {
			const isSelected = commit ? ctx.targetMode : node.getAttribute('aria-pressed') === 'true'
			node.classList.toggle(HIGHLIGHTED_CLASS, isSelected)
		}

		ctx.domUpdates.clear()
		ctx.touchedNodes.clear()

		if (rootElementRef.current) {
			rootElementRef.current.classList.remove(IS_DRAGGING_CLASS)
			rootElementRef.current = null
		}

		if (commit && ctx.pendingChanges.size > 0) {
			const characters = ctx.pendingChanges.size
			selectionStore.toggleCodePointsBatch(ctx.pendingChanges, ctx.targetMode)

			trackEvent('glyph-selection-changed', { characters, selected: ctx.targetMode })
		} else if (!commit) {
			lastAnchorRef.current = ctx.previousAnchor
		}

		ctx.pendingChanges.clear()
	}, [])

	const { onPointerDown } = usePointerPath({
		onCancel: () => finishDrag(false),
		onEnd: () => finishDrag(true),

		// Stage pointer samples locally; each store write rebuilds activeCodePoints and updates every cell.
		onPoint: (clientX, clientY) => {
			const ctx = context.current
			const root = rootElementRef.current
			if (!root) return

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
					ctx.touchedNodes.add(button)
				}
			}

			if (ctx.domUpdates.size > 0 && !ctx.rafId) {
				ctx.rafId = requestAnimationFrame(() => {
					if (ctx.targetMode) {
						for (const node of ctx.domUpdates) node.classList.add(HIGHLIGHTED_CLASS)
					} else {
						for (const node of ctx.domUpdates) node.classList.remove(HIGHLIGHTED_CLASS)
					}

					ctx.domUpdates.clear()
					ctx.rafId = 0
				})
			}
		},

		onStart: (event) => {
			const target = event.target
			if (!(target instanceof HTMLElement)) return false

			const button = target.closest('[data-cp]')
			if (!(button instanceof HTMLElement)) return false

			const codePointAttr = button.getAttribute('data-cp')
			if (!codePointAttr) return false
			const codePoint = Number(codePointAttr)

			const isCurrentlyOn = button.getAttribute('aria-pressed') === 'true'
			const targetMode = !isCurrentlyOn

			const container = event.currentTarget
			if (!(container instanceof HTMLElement)) return false

			if (event.shiftKey && lastAnchorRef.current !== null) {
				const startIndex = indexByCodePoint.get(lastAnchorRef.current)
				const endIndex = indexByCodePoint.get(codePoint)

				if (startIndex !== undefined && endIndex !== undefined) {
					const min = Math.min(startIndex, endIndex)
					const max = Math.max(startIndex, endIndex)
					const batchSet = new Set<number>()
					for (let i = min; i <= max; i++) batchSet.add(codePoints[i])

					selectionStore.toggleCodePointsBatch(batchSet, targetMode)
					trackEvent('glyph-selection-changed', {
						characters: batchSet.size,
						selected: targetMode,
					})

					return false
				}
			}

			const ctx = context.current
			ctx.previousAnchor = lastAnchorRef.current
			lastAnchorRef.current = codePoint
			ctx.targetMode = targetMode
			ctx.pendingChanges = new Set([codePoint])
			ctx.domUpdates = new Set()
			ctx.touchedNodes = new Set([button])

			if (targetMode) {
				button.classList.add(HIGHLIGHTED_CLASS)
			} else {
				button.classList.remove(HIGHLIGHTED_CLASS)
			}

			rootElementRef.current = container
			container.classList.add(IS_DRAGGING_CLASS)

			isDraggingRef.current = true
		},

		step: 20,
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
		trackEvent('glyph-selection-changed', { characters: 1, selected: !currentState })
	}, [])

	return { onKeyDown, onPointerDown }
}
