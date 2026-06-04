export function scheduleIdle(task: () => void) {
	if ('requestIdleCallback' in window) {
		const id = requestIdleCallback(task, { timeout: 3000 })
		return () => cancelIdleCallback(id)
	}

	const id = setTimeout(task, 0)
	return () => clearTimeout(id)
}
