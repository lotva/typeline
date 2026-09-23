type FilesizeUnit = 'B' | 'kB' | 'MB'

export function formatFilesize(bytes: number): { unit: FilesizeUnit; value: string } {
	const unit = bytes < 1024 ? 'B' : bytes < 1024 * 1024 ? 'kB' : 'MB'
	if (unit === 'B') return { unit, value: String(bytes) }
	if (unit === 'kB') return { unit, value: String(Math.round(bytes / 1024)) }

	return { unit, value: (bytes / (1024 * 1024)).toFixed(1) }
}
