import { batch } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'
import { selectionStore } from '@/modules/root/model/workspace'

import { usePointerPath } from './usePointerPath'

type DragType = 'lang' | 'preset'

const IS_DRAGGING_CLASS = '_is-dragging'

const isOn = (key: string, type: DragType): boolean =>
	type === 'lang'
		? selectionStore.selectedLanguages.value.has(key)
		: selectionStore.activePresets.value.has(key)

const toggle = (key: string, type: DragType) => {
	const selected = !isOn(key, type)
	if (type === 'lang') {
		selectionStore.toggleLanguage(key)
		trackEvent('language-toggled', { language: key, selected })
	} else {
		selectionStore.togglePreset(key)
		trackEvent('preset-toggled', { preset: key, selected })
	}
}

export function useFilterSelectionDrag() {
	const rootElementRef = useRef<HTMLElement | null>(null)

	const context = useRef({
		activated: false,
		initialKey: null as string | null,
		targetMode: false,
		touchedKeys: new Set<string>(),
		type: null as DragType | null,
	})

	const applyToggle = (key: string) => {
		const ctx = context.current
		if (!ctx.type || ctx.touchedKeys.has(key)) return
		ctx.touchedKeys.add(key)

		if (isOn(key, ctx.type) !== ctx.targetMode) {
			toggle(key, ctx.type)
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
			const type = row.getAttribute('data-drag-type')

			if (!key || (type !== 'lang' && type !== 'preset')) return false

			const container = event.currentTarget
			if (!(container instanceof HTMLElement)) return false

			rootElementRef.current = container

			const ctx = context.current
			ctx.type = type
			ctx.targetMode = !isOn(key, type)
			ctx.touchedKeys = new Set()
			ctx.initialKey = key
			ctx.activated = false

			container.classList.add(IS_DRAGGING_CLASS)
		},

		onPoint: (clientX, clientY) => {
			const ctx = context.current
			const root = rootElementRef.current
			if (!root || !ctx.type) return

			const el = document.elementFromPoint(clientX, clientY)
			if (!el || !root.contains(el)) return

			const row = el.closest('[data-drag-key]')
			if (!(row instanceof HTMLElement)) return
			if (row.getAttribute('data-drag-type') !== ctx.type) return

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
			ctx.type = null
		},
	})

	return { onPointerDown }
}
