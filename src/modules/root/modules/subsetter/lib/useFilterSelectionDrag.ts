import { batch } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { selectionStore } from '@/modules/root/model/workspace'

import { usePointerPath } from './usePointerPath'

const IS_DRAGGING_CLASS = 'isDragging'

export function useFilterSelectionDrag() {
	const rootElementRef = useRef<HTMLElement | null>(null)

	const context = useRef({
		targetMode: false,
		touchedKeys: new Set<string>(),
		initialKey: null as string | null,
		activated: false,
	})

	const applyToggle = (key: string) => {
		const ctx = context.current
		if (ctx.touchedKeys.has(key)) return

		ctx.touchedKeys.add(key)

		const isSelected = selectionStore.selectedLanguages.value.has(key)
		if (isSelected !== ctx.targetMode) {
			selectionStore.toggleLanguage(key)
		}
	}

	const { onPointerDown } = usePointerPath({
		step: 10,
		onStart: (event) => {
			const target = event.target
			if (!(target instanceof HTMLElement)) return false

			const row = target.closest('[data-drag-key]')
			if (!(row instanceof HTMLElement)) return false

			const key = row.getAttribute('data-drag-key')
			if (!key || row.getAttribute('data-drag-type') !== 'lang') return false

			const container = event.currentTarget
			if (!(container instanceof HTMLElement)) return false

			rootElementRef.current = container

			const isCurrentlyOn = selectionStore.selectedLanguages.value.has(key)
			const ctx = context.current
			ctx.targetMode = !isCurrentlyOn
			ctx.touchedKeys = new Set()
			ctx.initialKey = key
			ctx.activated = false

			container.classList.add(IS_DRAGGING_CLASS)
		},

		onPoint: (pageX, pageY) => {
			const ctx = context.current
			const root = rootElementRef.current
			if (!root) return

			const clientX = pageX - window.scrollX
			const clientY = pageY - window.scrollY

			const el = document.elementFromPoint(clientX, clientY)
			if (!el || !root.contains(el)) return

			const row = el.closest('[data-drag-key]')
			if (!(row instanceof HTMLElement)) return
			if (row.getAttribute('data-drag-type') !== 'lang') return

			const key = row.getAttribute('data-drag-key')
			if (!key) return

			if (!ctx.activated && key !== ctx.initialKey) {
				ctx.activated = true

				batch(() => {
					applyToggle(ctx.initialKey!)
					applyToggle(key)
				})
			} else if (ctx.activated) {
				applyToggle(key)
			}
		},

		onEnd: () => {
			const ctx = context.current

			if (rootElementRef.current) {
				rootElementRef.current.classList.remove(IS_DRAGGING_CLASS)
				rootElementRef.current = null
			}

			ctx.touchedKeys.clear()
			ctx.initialKey = null
			ctx.activated = false
		},
	})

	return { onPointerDown }
}
