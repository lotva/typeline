import { batch } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { usePointerPath } from '../lib/usePointerPath'

function findCheckbox(target: EventTarget | null, root: HTMLElement) {
	if (!(target instanceof Element)) return null

	const label = target.closest('label')
	const checkbox = label?.querySelector<HTMLInputElement>('input[type="checkbox"]')

	return checkbox && root.contains(checkbox) && !checkbox.disabled ? checkbox : null
}

export function useCheckboxOptionDrag() {
	const rootRef = useRef<HTMLElement | null>(null)
	const suppressClickRef = useRef(false)
	const context = useRef({
		active: false,
		initial: null as HTMLInputElement | null,
		seen: new Set<HTMLInputElement>(),
		targetChecked: false,
	})

	const applySelection = (checkbox: HTMLInputElement) => {
		const state = context.current
		if (state.seen.has(checkbox)) return

		state.seen.add(checkbox)
		if (checkbox.checked !== state.targetChecked) checkbox.click()
	}

	const finishDrag = (completed: boolean) => {
		const state = context.current

		rootRef.current?.classList.remove('_is-dragging')
		rootRef.current = null

		suppressClickRef.current = completed ? state.active : true
		state.initial = null
		state.seen.clear()
		state.active = false
	}

	const { onPointerDown: startDrag } = usePointerPath({
		onEnd() {
			finishDrag(true)
		},

		onCancel() {
			finishDrag(false)
		},

		onPoint(clientX, clientY) {
			const root = rootRef.current
			if (!root) return

			const target = document.elementFromPoint(clientX, clientY)
			const checkbox = findCheckbox(target, root)
			if (!checkbox) return

			const state = context.current
			if (!state.active && checkbox !== state.initial) {
				state.active = true
				batch(() => {
					if (state.initial) applySelection(state.initial)
					applySelection(checkbox)
				})
			} else if (state.active) {
				applySelection(checkbox)
			}
		},

		onStart(event) {
			const root = event.currentTarget
			if (!(root instanceof HTMLElement)) return false

			const checkbox = findCheckbox(event.target, root)
			if (!checkbox) return false

			const state = context.current
			state.active = false
			state.initial = checkbox
			state.seen = new Set()
			state.targetChecked = !checkbox.checked

			rootRef.current = root
			root.classList.add('_is-dragging')
		},
	})

	return {
		onClickCapture(event: MouseEvent) {
			if (!suppressClickRef.current || !event.isTrusted || event.detail === 0) return

			suppressClickRef.current = false
			event.preventDefault()
			event.stopPropagation()
		},

		onPointerDown(event: PointerEvent) {
			suppressClickRef.current = false
			startDrag(event)
		},
	}
}
