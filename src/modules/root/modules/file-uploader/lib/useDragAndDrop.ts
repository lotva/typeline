import { batch, useSignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

export function useDragAndDrop(onDropCallback: (file: File) => void | Promise<void>) {
	const globalDragOver = useSignal(false)
	const zoneDragOver = useSignal(false)

	const dragCounterRef = useRef(0)
	const zoneDragCounterRef = useRef(0)

	useEffect(() => {
		const onDragEnter = () => {
			dragCounterRef.current++
			if (!zoneDragOver.value) globalDragOver.value = true
		}

		const onDragLeave = () => {
			dragCounterRef.current--
			if (dragCounterRef.current === 0) globalDragOver.value = false
		}

		const onDragOver = (e: DragEvent) => e.preventDefault()

		const onDrop = async (e: DragEvent) => {
			e.preventDefault()
			dragCounterRef.current = 0

			batch(() => {
				globalDragOver.value = false
				zoneDragOver.value = false
			})

			const files = e.dataTransfer?.files
			if (files?.length) await onDropCallback(files[0])
		}

		window.addEventListener('dragenter', onDragEnter)
		window.addEventListener('dragleave', onDragLeave)
		window.addEventListener('dragover', onDragOver)
		window.addEventListener('drop', onDrop)

		return () => {
			window.removeEventListener('dragenter', onDragEnter)
			window.removeEventListener('dragleave', onDragLeave)
			window.removeEventListener('dragover', onDragOver)
			window.removeEventListener('drop', onDrop)
		}
	}, [onDropCallback, zoneDragOver, globalDragOver])

	const zoneHandlers = {
		onDragEnter: (e: DragEvent) => {
			e.preventDefault()
			zoneDragCounterRef.current++
			batch(() => {
				zoneDragOver.value = true
				globalDragOver.value = false
			})
		},

		onDragLeave: (e: DragEvent) => {
			e.preventDefault()
			zoneDragCounterRef.current--
			if (zoneDragCounterRef.current === 0) {
				batch(() => {
					zoneDragOver.value = false
					if (dragCounterRef.current > 0) {
						globalDragOver.value = true
					}
				})
			}
		},

		onDragOver: (e: DragEvent) => e.preventDefault(),

		onDrop: async (e: DragEvent) => {
			e.preventDefault()
			e.stopPropagation()

			zoneDragCounterRef.current = 0
			dragCounterRef.current = 0

			batch(() => {
				zoneDragOver.value = false
				globalDragOver.value = false
			})

			const files = e.dataTransfer?.files
			if (files?.length) await onDropCallback(files[0])
		},
	}

	return {
		globalDragOver,
		zoneDragOver,
		zoneHandlers,
	}
}

export type DragAndDropController = ReturnType<typeof useDragAndDrop>
