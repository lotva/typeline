import { batch, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus'

import { getFontAnalyzer, type FontMeta } from '@/modules/engine'

import { GeneratorModel, type GeneratorStore } from './generator'
import { SelectionModel, type SelectionStore } from './selection'

export interface WorkspaceStore {
	fontName: ReadonlySignal<string>
	fontUrl: ReadonlySignal<string | null>
	fontData: ReadonlySignal<FontData | null>
	fontMeta: ReadonlySignal<FontMeta | null>
	isAnalyzing: ReadonlySignal<boolean>

	selection: SelectionStore
	generator: GeneratorStore

	processFile(file: File): Promise<void>
	handleFileChange(event: Event): Promise<void>
	loadExampleFont(): Promise<void>
	processSystemFont(fontMetadata: any): Promise<void>
	download(): void
}

export const WorkspaceModel = createModel<WorkspaceStore>(() => {
	const fontName = signal<string>('font.woff2')
	const fontUrl = signal<string | null>(null)
	const fontMeta = signal<FontMeta | null>(null)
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

			const meta = await engine.getMeta(buffer)
			const data = await engine.analyze(meta.codePoints)

			const url = URL.createObjectURL(new Blob([buffer]))

			const hasLatin = data.presets.some((p) => p.id === 'Latin')

			batch(() => {
				fontBuffer.value = buffer
				fontData.value = data
				fontMeta.value = meta
				fontUrl.value = url

				selection.reset(hasLatin ? ['Latin'] : [])
				generator.reset()
			})
		} catch (error) {
			console.error('Processing failed:', error)
		} finally {
			isAnalyzing.value = false
		}
	}

	return {
		fontData,
		fontMeta,
		fontName,
		fontUrl,

		isAnalyzing,

		generator,
		selection,

		processFile,

		download() {
			const data = generator.result.value
			if (!data) return

			const url = URL.createObjectURL(
				new Blob([new Uint8Array(Array.from(data))], { type: 'font/woff2' }),
			)

			Object.assign(document.createElement('a'), {
				download: fontName.value,
				href: url,
			}).click()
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
				await processFile(new File([blob], 'martian-mono.woff2', { type: 'font/woff2' }))
			} catch (error) {
				console.error('Error loading example:', error)
			}
		},

		async processSystemFont(fontMetadata: any) {
			try {
				batch(() => {
					isAnalyzing.value = true
					fontName.value = `${fontMetadata.fullName}-subset.woff2`
				})

				const blob = await fontMetadata.blob()
				await processFile(new File([blob], fontName.value, { type: 'font/woff2' }))
			} catch (error) {
				console.error('System font processing failed:', error)
				isAnalyzing.value = false
			}
		},
	}
})

export const workspaceStore = new WorkspaceModel()

export const selectionStore = workspaceStore.selection
export const generatorStore = workspaceStore.generator
