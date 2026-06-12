import { batch } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { usePointerPath } from './usePointerPath'

type FilterType = 'lang' | 'script'

interface FilterItem {
	key: string
	type: FilterType
	left: number
	right: number
	top: number
	bottom: number
}

const isLanguageSelected = (key: string) => selectionStore.selectedLanguages.value.has(key)

const isScriptChecked = (row: HTMLElement) => {
	const checkbox = row.querySelector('input[type="checkbox"]')
	return checkbox instanceof HTMLInputElement && checkbox.checked
}

const readInitialState = (type: FilterType, key: string, row: HTMLElement) =>
	type === 'lang' ? isLanguageSelected(key) : isScriptChecked(row)

const buildItemCache = (container: HTMLElement, type: FilterType): FilterItem[] => {
	const elements = container.querySelectorAll(`[data-drag-type="${type}"]`)
	const scrollX = window.scrollX
	const scrollY = window.scrollY

	return Array.from(elements).map((element) => {
		const rect = element.getBoundingClientRect()
		return {
			key: element.getAttribute('data-drag-key')!,
			type,
			left: rect.left + scrollX,
			right: rect.right + scrollX,
			top: rect.top + scrollY,
			bottom: rect.bottom + scrollY,
		}
	})
}

const blockClick = (e: MouseEvent) => {
	e.stopPropagation()
	e.preventDefault()
}

export function useFilterSelectionDrag() {
	const context = useRef({
		targetMode: false,
		type: null as FilterType | null,
		touchedKeys: new Set<string>(),
		initialKey: null as string | null,
		items: [] as FilterItem[],
		activated: false,
	})

	const commitLanguageToggle = (key: string) => {
		const ctx = context.current

		if (isLanguageSelected(key) !== ctx.targetMode) {
			selectionStore.toggleLanguage(key)
		}
	}

	const commitScriptToggle = (key: string) => {
		const ctx = context.current

		const fontData = workspaceStore.fontData.value
		const script = fontData?.scriptTree.find((s) => s.scriptKey === key)
		if (!script) return

		const langKeys = script.languages.map((l) => l.key)
		const allSelected = langKeys.every((k) => isLanguageSelected(k))
		const anySelected = langKeys.some((k) => isLanguageSelected(k))

		batch(() => {
			if (ctx.targetMode && !allSelected) {
				selectionStore.toggleScript(key)
			} else if (!ctx.targetMode && anySelected) {
				if (allSelected) {
					selectionStore.toggleScript(key)
				} else {
					langKeys.forEach((k) => {
						if (isLanguageSelected(k)) selectionStore.toggleLanguage(k)
					})
				}
			}
		})
	}

	const applyToggle = (key: string) => {
		const ctx = context.current

		if (!ctx.type || !ctx.touchedKeys.has(key)) return
		ctx.touchedKeys.delete(key)

		if (ctx.type === 'lang') {
			commitLanguageToggle(key)
		} else {
			commitScriptToggle(key)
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
			const rawType = row.getAttribute('data-drag-type')
			if (!key || (rawType !== 'lang' && rawType !== 'script')) return false
			const type = rawType as FilterType

			const isCurrentlyOn = readInitialState(type, key, row)

			const ctx = context.current
			ctx.targetMode = !isCurrentlyOn
			ctx.type = type
			ctx.touchedKeys = new Set([key])
			ctx.initialKey = key
			ctx.items = []
			ctx.activated = false

			const container = event.currentTarget
			if (!(container instanceof HTMLElement)) return false

			ctx.items = buildItemCache(container, type)
		},

		onPoint: (x, y) => {
			const ctx = context.current
			if (!ctx.type) return

			for (const item of ctx.items) {
				const isInside = x >= item.left && x <= item.right && y >= item.top && y <= item.bottom
				if (!isInside) continue

				if (!ctx.touchedKeys.has(item.key)) {
					ctx.touchedKeys.add(item.key)
				}

				if (!ctx.activated && item.key !== ctx.initialKey) {
					ctx.activated = true

					window.addEventListener('click', blockClick, { capture: true, once: true })

					batch(() => {
						for (const k of ctx.touchedKeys) {
							applyToggle(k)
						}
					})
				} else if (ctx.activated) {
					applyToggle(item.key)
				}

				break
			}
		},

		onEnd: () => {
			const ctx = context.current
			ctx.touchedKeys.clear()
			ctx.items = []
			ctx.type = null
			ctx.initialKey = null
			ctx.activated = false
		},
	})

	return { onPointerDown }
}
