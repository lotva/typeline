export const EXCLUDE_UNICODES_INPUT_ID = 'exclude-unicodes'

function afterNextPaint(callback: () => void) {
	requestAnimationFrame(() => {
		requestAnimationFrame(callback)
	})
}

/** Focus Exclude unicodes and center it in the editor sidebar scrollport. */
export function focusExcludeUnicodesInput() {
	afterNextPaint(() => {
		const input = document.getElementById(EXCLUDE_UNICODES_INPUT_ID)
		const sidebar = input?.closest('[data-editor-sidebar]')
		if (!(input instanceof HTMLTextAreaElement) || !(sidebar instanceof HTMLElement)) return

		input.focus({ preventScroll: true })

		const inputRect = input.getBoundingClientRect()
		const sidebarRect = sidebar.getBoundingClientRect()
		const centeredOffset = (sidebar.clientHeight - inputRect.height) / 2

		sidebar.scrollBy({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			top: inputRect.top - sidebarRect.top - centeredOffset,
		})
	})
}
