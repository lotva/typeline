import {
	batch,
	createModel,
	effect,
	signal,
	type ReadonlySignal,
} from '@preact/signals'

import type { FontData } from '@/modules/corpus'
import { getFontAnalyzer } from '@/modules/engine/instance'

import { GeneratorModel, type GeneratorStore } from './generator'
import { SelectionModel, type SelectionStore } from './selection'

export interface WorkspaceStore {
	fontName: ReadonlySignal<string>
	fontUrl: ReadonlySignal<string | null>
	fontData: ReadonlySignal<FontData | null>
	isAnalyzing: ReadonlySignal<boolean>

	selection: SelectionStore
	generator: GeneratorStore

	processFile(file: File): Promise<void>
	handleFileChange(event: Event): Promise<void>
	loadExampleFont(): Promise<void>
	loadSystemFont(): Promise<void>
	download(): void
}

export const WorkspaceModel = createModel<WorkspaceStore>(() => {
	const fontName = signal<string>('font.woff2')
	const fontUrl = signal<string | null>(null)
	const fontData = signal<FontData | null>(null)
	const fontBuffer = signal<ArrayBuffer | null>(null)
	const isAnalyzing = signal(false)

	const selection = new SelectionModel(fontData)
	const generator = new GeneratorModel(fontBuffer, selection.activeCodePoints)

	effect(() => {
		const url = fontUrl.value
		return () => {
			if (url) URL.revokeObjectURL(url)
		}
	})

	async function processFile(file: File) {
		batch(() => {
			isAnalyzing.value = true
			fontName.value = `${file.name.replace(/\.[^/.]+$/, '')}-subset.woff2`
		})

		try {
			const engine = await getFontAnalyzer()
			const buffer = await file.arrayBuffer()

			const { codePoints } = await engine.getMeta(buffer)
			const data = await engine.analyze(codePoints)

			const blob = new Blob([buffer])
			const url = URL.createObjectURL(blob)

			batch(() => {
				fontBuffer.value = buffer
				fontData.value = data
				fontUrl.value = url

				selection.reset()
				generator.reset()
			})
		} catch (error) {
			console.error('Processing failed:', error)
		} finally {
			isAnalyzing.value = false
		}
	}

	return {
		fontName,
		fontUrl,
		fontData,
		isAnalyzing,

		selection,
		generator,

		processFile,

		download() {
			const data = generator.processedFont.value
			if (!data) return

			const safeArray = Array.from(data)
			const url = URL.createObjectURL(
				new Blob([new Uint8Array(safeArray)], { type: 'font/woff2' }),
			)

			const a = Object.assign(document.createElement('a'), {
				download: fontName.value,
				href: url,
			})

			a.click()

			setTimeout(() => URL.revokeObjectURL(url), 1000)
		},

		async handleFileChange(event: Event) {
			if (!(event.target instanceof HTMLInputElement)) return

			const file = event.target.files?.[0]
			if (!file) return

			await processFile(file)
			event.target.value = ''
		},

		async loadExampleFont() {
			try {
				const response = await fetch('/fonts/martian-mono.woff2')
				if (!response.ok) throw new Error('Failed to load example font')

				const blob = await response.blob()
				const file = new File([blob], 'martian-mono.woff2', {
					type: 'font/woff2',
				})

				await processFile(file)
			} catch (error) {
				console.error('Error loading example:', error)
			}
		},

		async loadSystemFont() {
			try {
				if (!('queryLocalFonts' in window)) {
					throw new Error(
						'Local Font Access API is not supported in this browser.',
					)
				}

				// @ts-ignore
				const fonts = await window.queryLocalFonts()
				const selectedFont = fonts[0]

				if (!selectedFont) throw new Error('No fonts found')

				const blob = await selectedFont.blob()
				const file = new File([blob], `${selectedFont.fullName}.ttf`, {
					type: 'font/ttf',
				})

				await processFile(file)
			} catch (error) {
				console.error('System font access failed:', error)
			}
		},
	}
})

export const workspaceStore = new WorkspaceModel()

export const selectionStore = workspaceStore.selection
export const generatorStore = workspaceStore.generator
