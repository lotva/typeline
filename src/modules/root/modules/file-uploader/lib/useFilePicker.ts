import { useCallback, useRef } from 'preact/hooks'

export function useFilePicker() {
	const inputRef = useRef<HTMLInputElement>(null)
	const chooseFile = useCallback(() => inputRef.current?.click(), [])

	return { chooseFile, inputRef }
}

export type FilePickerController = ReturnType<typeof useFilePicker>
