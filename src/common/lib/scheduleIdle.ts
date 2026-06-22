export function scheduleIdle(task: () => void, options?: { timeout?: number }) {
	if ('requestIdleCallback' in window) {
		const id = requestIdleCallback(task, { timeout: options?.timeout ?? 3000 })
		return () => cancelIdleCallback(id)
	}

	const id = setTimeout(task, options?.timeout ?? 0)
	return () => clearTimeout(id)
}
