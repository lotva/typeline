import { workspaceStore } from '@/modules/root/model/workspace'
import { useCallback, useEffect, useRef } from 'preact/hooks'

export function useGlyphSelectionDrag() {
	const dragState = useRef({
		isDragging: false,
		targetMode: false,
		pendingChanges: new Set<number>(),
	})

	const stopDrag = useCallback(() => {
		if (!dragState.current.isDragging) return
		dragState.current.isDragging = false

		const { pendingChanges, targetMode } = dragState.current

		if (pendingChanges.size > 0) {
			workspaceStore.selection.toggleGlyphsBatch(pendingChanges, targetMode)
			pendingChanges.clear()
		}

		window.removeEventListener('pointerup', stopDrag)
		window.removeEventListener('pointercancel', stopDrag)
	}, [])

	useEffect(() => {
		return () => {
			window.removeEventListener('pointerup', stopDrag)
			window.removeEventListener('pointercancel', stopDrag)
		}
	}, [stopDrag])

	const handlePointerDown = useCallback(
		(e: PointerEvent) => {
			const button = (e.target as HTMLElement).closest('[data-cp]')
			if (!button) return

			if (e.button === 0) e.preventDefault()

			const cp = Number(button.getAttribute('data-cp'))

			const isCurrentlyOn = button.getAttribute('aria-pressed') === 'true'
			const targetMode = !isCurrentlyOn

			dragState.current = {
				isDragging: true,
				targetMode,
				pendingChanges: new Set([cp]),
			}

			button.setAttribute('aria-pressed', String(targetMode))

			window.addEventListener('pointerup', stopDrag)
			window.addEventListener('pointercancel', stopDrag)
		},
		[stopDrag],
	)

	const handlePointerOver = useCallback(
		(e: PointerEvent) => {
			if (!dragState.current.isDragging) return

			if (e.buttons === 0) {
				stopDrag()
				return
			}

			const button = (e.target as HTMLElement).closest('[data-cp]')
			if (!button) return

			const cp = Number(button.getAttribute('data-cp'))
			const isCurrentlyOn = button.getAttribute('aria-pressed') === 'true'

			if (isCurrentlyOn !== dragState.current.targetMode) {
				dragState.current.pendingChanges.add(cp)
				button.setAttribute(
					'aria-pressed',
					String(dragState.current.targetMode),
				)
			}
		},
		[stopDrag],
	)

	const handleKeyDown = useCallback((e: KeyboardEvent) => {
		if (dragState.current.isDragging) return

		const button = (e.target as HTMLElement).closest('[data-cp]')
		if (!button) return

		const isActivation = e.code === 'Space' || e.code === 'Enter'
		if (!isActivation) return

		e.preventDefault()

		const cp = Number(button.getAttribute('data-cp'))
		const currentState = button.getAttribute('aria-pressed') === 'true'

		workspaceStore.selection.toggleGlyphsBatch(new Set([cp]), !currentState)

		button.setAttribute('aria-pressed', String(!currentState))
	}, [])

	return {
		handlePointerDown,
		handlePointerOver,
		handleKeyDown,
	}
}
