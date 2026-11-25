const TIMEOUT_MS = 5_000
const POLL_INTERVAL_MS = 10

export async function waitFor(predicate: () => boolean, description: string): Promise<void> {
	const deadline = Date.now() + TIMEOUT_MS

	while (!predicate()) {
		const remaining = deadline - Date.now()
		if (remaining <= 0) {
			throw new Error(`Timed out after ${TIMEOUT_MS} ms waiting for ${description}`)
		}

		await new Promise<void>((resolve) => setTimeout(resolve, Math.min(POLL_INTERVAL_MS, remaining)))
	}
}
