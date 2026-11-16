import { signal, useSignalEffect, type ReadonlySignal } from '@preact/signals'

import { trackFailure } from '@/common/lib/analytics'

import { workspaceStore } from '../model/workspace'

const PREVIEW_FACE = {
	stretch: '10% 500%',
	style: 'oblique -90deg 90deg',
	weight: '1 1000',
} as const

const fontFamily = signal<string | null>(null)
export const previewFontFamily: ReadonlySignal<string | null> = fontFamily

let fontFaceId = 0

export function usePreviewFontFace() {
	useSignalEffect(function loadFontFace() {
		const url = workspaceStore.fontUrl.value
		fontFamily.value = null
		if (!url) return

		let canceled = false
		const family = `TypelinePreview-${++fontFaceId}`
		const font = new FontFace(family, `url(${JSON.stringify(url)})`, PREVIEW_FACE)

		void font
			.load()
			.then(() => {
				if (canceled) return
				document.fonts.add(font)
				fontFamily.value = family
			})
			.catch((error) => {
				if (canceled) return
				console.error('Preview font loading failed:', error)
				trackFailure('font-preview', error, {
					format: workspaceStore.fontMeta.value?.format ?? 'unknown',
					operation: 'font-preview',
					stage: 'font-face-load',
				})
			})

		return () => {
			canceled = true
			document.fonts.delete(font)
			if (fontFamily.peek() === family) fontFamily.value = null
		}
	})
}
