type FilesizeUnit = 'B' | 'KB' | 'MB'

export function formatFilesize(
	bytes: number,
	unit: FilesizeUnit = bytes < 1024 ? 'B' : bytes < 1024 * 1024 ? 'KB' : 'MB',
): { unit: FilesizeUnit; value: string } {
	if (unit === 'B') return { unit, value: String(bytes) }
	if (unit === 'KB') return { unit, value: String(Math.round(bytes / 1024)) }

	return { unit, value: (bytes / (1024 * 1024)).toFixed(1) }
}
