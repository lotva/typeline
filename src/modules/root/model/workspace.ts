import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus'

import { trackEvent } from '@/common/lib/analytics'
import { getFontAnalyzer, type FontMeta } from '@/modules/engine'

import { LayoutFeaturesModel, type LayoutFeaturesStore } from '../modules/layout-features'
import { CharactersModel, type CharactersStore } from '../modules/subsetter'
import { VariationModel, type VariationStore } from '../modules/variable-axes'
import {
	FAILURE_DEFINITIONS,
	failureCodeFromError,
	type FailureCode,
	type FailureReporter,
} from './failure'
import { GeneratorModel, type GeneratorDeps, type GeneratorStore } from './generator'

export type FontSource = 'drop' | 'example' | 'file-picker' | 'system'

export interface WorkspaceStore {
	fontName: ReadonlySignal<string>
	sourceName: ReadonlySignal<string>
	fontUrl: ReadonlySignal<string | null>
	fontData: ReadonlySignal<FontData | null>
	fontMeta: ReadonlySignal<FontMeta | null>
	isAnalyzing: ReadonlySignal<boolean>
	failure: ReadonlySignal<FailureCode | null>

	selection: CharactersStore
	layoutFeatures: LayoutFeaturesStore
	variation: VariationStore
	generator: GeneratorStore

	processFile(file: File, source: FontSource): Promise<void>
	handleFileChange(event: Event): Promise<void>
	loadExampleFont(): Promise<void>
	processSystemFont(fontMetadata: { blob(): Promise<Blob>; fullName: string }): Promise<void>
	clearFailure(): void
	download(): void
}

export type FontAnalyzerPort = {
	analyze(codePoints: number[]): Promise<FontData>
	getMeta(buffer: ArrayBuffer | Uint8Array): Promise<FontMeta>
}

export type WorkspaceDeps = {
	fetch?: typeof fetch
	generator?: GeneratorDeps
	getFontAnalyzer?: () => Promise<FontAnalyzerPort>
}

function subsetFileName(source: string) {
	return `${source.replace(/\.[^/.]+$/, '')}-subset.woff2`
}

export const WorkspaceModel = createModel<WorkspaceStore, [WorkspaceDeps?]>((deps = {}) => {
	const resolveAnalyzer = deps.getFontAnalyzer ?? getFontAnalyzer
	const fetchImpl = deps.fetch ?? fetch

	const sourceName = signal<string>('font.woff2')
	const fontName = computed(() => subsetFileName(sourceName.value))
	const fontUrl = signal<string | null>(null)
	const fontMeta = signal<FontMeta | null>(null)
	const fontData = signal<FontData | null>(null)
	const fontBuffer = signal<ArrayBuffer | null>(null)

	const isAnalyzing = signal(false)
	const failure = signal<FailureCode | null>(null)

	const reportFailure: FailureReporter = (code, cause) => {
		const { message, severity } = FAILURE_DEFINITIONS[code]
		const logMessage = `[typeline:${code}] ${message}`

		if (severity === 'warn') console.warn(logMessage, cause)
		else console.error(logMessage, cause)

		failure.value = code
		trackEvent('operation-failed', { code })
	}

	const clearFailure = () => {
		failure.value = null
	}

	const selection = new CharactersModel(fontData)
	const layoutFeatures = new LayoutFeaturesModel(fontMeta)
	const variation = new VariationModel()
	const generator = new GeneratorModel(
		{
			codePoints: selection.activeCodePoints,
			dropFeatures: layoutFeatures.dropFeatures,
			source: fontBuffer,
			variationAxes: variation.subsetAxes,
		},
		{
			...deps.generator,
			clearFailure,
			reportFailure,
		},
	)

	let loadVersion = 0

	effect(() => {
		const url = fontUrl.value
		return () => {
			if (url) URL.revokeObjectURL(url)
		}
	})

	async function processFile(file: File, source: FontSource) {
		const version = ++loadVersion
		clearFailure()
		isAnalyzing.value = true

		try {
			const engine = await resolveAnalyzer()
			const buffer = await file.arrayBuffer()

			const meta = await engine.getMeta(buffer)
			const data = await engine.analyze(meta.codePoints)

			if (version !== loadVersion) return

			const url = URL.createObjectURL(new Blob([buffer]))

			batch(() => {
				fontBuffer.value = buffer
				fontData.value = data
				fontMeta.value = meta
				sourceName.value = file.name
				fontUrl.value = url

				selection.initialize()
				layoutFeatures.reset(meta.layoutFeatures)
				variation.initialize(meta.variableAxes, meta.namedInstances)
				generator.reset()
			})

			trackEvent('font-opened', {
				characters: meta.codePoints.length,
				format: meta.format,
				source,
				variable: meta.isVariable,
			})
		} catch (error) {
			if (version !== loadVersion) return

			const fallback = fontData.peek() ? 'font-replacement' : 'font-processing'
			reportFailure(failureCodeFromError(error, fallback), error)
		} finally {
			if (version === loadVersion) isAnalyzing.value = false
		}
	}

	return {
		failure,
		fontData,
		fontMeta,
		fontName,
		fontUrl,
		sourceName,

		isAnalyzing,

		generator,
		layoutFeatures,
		selection,
		variation,

		processFile,

		clearFailure,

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
			trackEvent('subset-downloaded', {
				characters: selection.activeCodePoints.value.size,
				format: fontMeta.value?.format ?? 'unknown',
				originalBytes: fontMeta.value?.fileSize ?? 0,
				subsetBytes: data.byteLength,
			})
			setTimeout(() => URL.revokeObjectURL(url), 1000)
		},

		async handleFileChange(event: Event) {
			if (!(event.target instanceof HTMLInputElement)) return

			const file = event.target.files?.[0]
			if (!file) return

			await processFile(file, 'file-picker')
			event.target.value = ''
		},

		async loadExampleFont() {
			clearFailure()

			let file: File

			try {
				const response = await fetchImpl('/martian-mono.woff2')
				if (!response.ok) throw new Error('Failed to load example font')

				const blob = await response.blob()
				file = new File([blob], 'martian-mono.woff2', { type: 'font/woff2' })
			} catch (error) {
				reportFailure('example-loading', error)
				return
			}

			await processFile(file, 'example')
		},

		async processSystemFont(fontMetadata) {
			clearFailure()

			let file: File

			try {
				const blob = await fontMetadata.blob()
				file = new File([blob], `${fontMetadata.fullName}.ttf`, { type: blob.type || 'font/ttf' })
			} catch (error) {
				reportFailure('system-font', error)
				return
			}

			await processFile(file, 'system')
		},
	}
})

export const workspaceStore = new WorkspaceModel()

export const selectionStore = workspaceStore.selection
export const generatorStore = workspaceStore.generator
