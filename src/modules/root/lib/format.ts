export function formatFilesize(bytes: number): { unit: string; value: string } {
	if (bytes < 1024) return { unit: 'B', value: String(bytes) }

	if (bytes < 1024 * 1024) return { unit: 'KB', value: String(Math.round(bytes / 1024)) }

	return { unit: 'MB', value: (bytes / (1024 * 1024)).toFixed(1) }
}
