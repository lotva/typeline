import { batch } from '@preact/signals'
import { useCallback } from 'preact/hooks'

import { getFontEngine } from '@/modules/engine'
import { fontInfo, fontName, isLoading, processedFont } from '../model'

export function useProcessor() {
	const processFile = useCallback(async (file: File) => {
		batch(() => {
			isLoading.value = true
			processedFont.value = null
			fontInfo.value = null
			fontName.value = `${file.name.replace(/\.[^/.]+$/, '')}-subset.woff2`
		})

		try {
			const engine = await getFontEngine()
			const buffer = await file.arrayBuffer()
			const info = await engine.getInfo(buffer)
			const result = await engine.processFont(buffer, 'ABCabc123-:.,!?&', {
				targetFormat: 'woff2',
			})

			batch(() => {
				fontInfo.value = info
				processedFont.value = result
			})
		} catch (error) {
			console.error('Processing failed:', error)
		} finally {
			isLoading.value = false
		}
	}, [])

	const handleDownload = useCallback(() => {
		if (!processedFont.value) return

		const blob = new Blob([new Uint8Array(processedFont.value)], {
			type: 'font/woff2',
		})
		const url = URL.createObjectURL(blob)

		const a = document.createElement('a')
		a.href = url
		a.download = fontName.value
		a.click()

		setTimeout(() => URL.revokeObjectURL(url), 1000)
	}, [])

	const handleFileChange = useCallback(
		async (event: Event) => {
			if (!(event.target instanceof HTMLInputElement)) return
			const file = event.target.files?.[0]
			if (!file) return
			await processFile(file)
			event.target.value = ''
		},
		[processFile],
	)

	return {
		handleDownload,
		handleFileChange,
		processFile,
	}
}
