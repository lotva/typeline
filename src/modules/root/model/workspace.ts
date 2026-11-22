import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus'

import { trackEvent, trackFailure } from '@/common/lib/analytics'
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

type LoadedFont = {
	buffer: ArrayBuffer
	data: FontData
	meta: FontMeta
	sourceName: string
	url: string
}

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

function fileContainer(file: File) {
	return file.name.match(/\.([^.]+)$/)?.[1]?.toLowerCase() ?? 'unknown'
}

export const WorkspaceModel = createModel<WorkspaceStore, [WorkspaceDeps?]>((deps = {}) => {
	const resolveAnalyzer = deps.getFontAnalyzer ?? getFontAnalyzer
	const fetchImpl = deps.fetch ?? fetch

	const font = signal<LoadedFont | null>(null)
	const sourceName = computed(() => font.value?.sourceName ?? 'font.woff2')
	const fontName = computed(() => subsetFileName(sourceName.value))
	const fontUrl = computed(() => font.value?.url ?? null)
	const fontMeta = computed(() => font.value?.meta ?? null)
	const fontData = computed(() => font.value?.data ?? null)
	const fontBuffer = computed(() => font.value?.buffer ?? null)

	const isAnalyzing = signal(false)
	const failure = signal<FailureCode | null>(null)

	const reportFailure: FailureReporter = (code, cause, context = {}) => {
		const { message, severity } = FAILURE_DEFINITIONS[code]
		const logMessage = `[typeline:${code}] ${message}`

		if (severity === 'warn') console.warn(logMessage, cause)
		else console.error(logMessage, cause)

		batch(() => {
			isAnalyzing.value = false
			failure.value = code
		})
		trackFailure(code, cause, { operation: 'font-operation', ...context })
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

	function beginLoad() {
		const version = ++loadVersion
		clearFailure()
		isAnalyzing.value = false
		return version
	}

	async function processFileForRequest(
		file: File,
		source: FontSource,
		version: number,
		startedAt = Date.now(),
	) {
		if (version !== loadVersion) return

		const hadFont = font.peek() !== null
		let stage = 'load-font-analyzer'
		isAnalyzing.value = true

		try {
			const engine = await resolveAnalyzer()
			stage = 'read-font-file'
			const buffer = await file.arrayBuffer()

			stage = 'read-font-metadata'
			const meta = await engine.getMeta(buffer)
			stage = 'analyze-font-characters'
			const data = await engine.analyze(meta.codePoints)

			if (version !== loadVersion) return

			const loadedFont: LoadedFont = {
				buffer,
				data,
				meta,
				sourceName: file.name,
				url: URL.createObjectURL(new Blob([buffer])),
			}

			stage = 'initialize-workspace'
			batch(() => {
				font.value = loadedFont

				selection.initialize()
				layoutFeatures.reset(meta.layoutFeatures)
				variation.initialize(meta.variableAxes, meta.namedInstances)
				generator.reset()
			})

			trackEvent('font-opened', {
				characters: meta.codePoints.length,
				container: fileContainer(file),
				durationMs: Date.now() - startedAt,
				features: meta.layoutFeatures.length,
				fileBytes: file.size,
				format: meta.format,
				source,
				variable: meta.isVariable,
				variableAxes: meta.variableAxes.length,
			})
		} catch (error) {
			if (version !== loadVersion) return

			const fallback = hadFont ? 'font-replacement' : 'font-processing'
			reportFailure(failureCodeFromError(error, fallback), error, {
				container: fileContainer(file),
				durationMs: Date.now() - startedAt,
				fileBytes: file.size,
				isReplacement: hadFont,
				operation: 'font-load',
				source,
				stage,
			})
		} finally {
			if (version === loadVersion) isAnalyzing.value = false
		}
	}

	effect(() => {
		const url = fontUrl.value
		return () => {
			if (url) URL.revokeObjectURL(url)
		}
	})

	async function processFile(file: File, source: FontSource) {
		const startedAt = Date.now()
		const version = beginLoad()
		trackEvent('font-load-started', {
			container: fileContainer(file),
			fileBytes: file.size,
			source,
		})
		await processFileForRequest(file, source, version, startedAt)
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

			const context = {
				axes: Object.keys(variation.subsetAxes.value).length,
				characters: selection.activeCodePoints.value.size,
				features: layoutFeatures.selected.value.size,
				format: fontMeta.value?.format ?? 'unknown',
				originalBytes: fontMeta.value?.fileSize ?? 0,
				subsetBytes: data.byteLength,
			}
			trackEvent('subset-download-started', context)

			let url: string | null = null
			try {
				url = URL.createObjectURL(
					new Blob([new Uint8Array(Array.from(data))], { type: 'font/woff2' }),
				)

				Object.assign(document.createElement('a'), {
					download: fontName.value,
					href: url,
				}).click()
				trackEvent('subset-downloaded', context)
				setTimeout(() => {
					if (url) URL.revokeObjectURL(url)
				}, 1000)
			} catch (error) {
				if (url) URL.revokeObjectURL(url)
				console.error('Subset download failed:', error)
				trackFailure('subset-download', error, {
					...context,
					operation: 'subset-download',
					stage: 'create-and-trigger-download',
				})
			}
		},

		async handleFileChange(event: Event) {
			if (!(event.target instanceof HTMLInputElement)) return

			const file = event.target.files?.[0]
			if (!file) return

			await processFile(file, 'file-picker')
			event.target.value = ''
		},

		async loadExampleFont() {
			const startedAt = Date.now()
			const version = beginLoad()
			trackEvent('font-load-started', { source: 'example' })

			let file: File
			let stage = 'fetch-example-font'

			try {
				const response = await fetchImpl('/martian-mono.ttf')
				if (!response.ok) throw new Error('Failed to load example font')

				stage = 'read-example-blob'
				const blob = await response.blob()
				file = new File([blob], 'martian-mono.ttf', { type: 'font/ttf' })
			} catch (error) {
				if (version === loadVersion) {
					reportFailure('example-loading', error, {
						durationMs: Date.now() - startedAt,
						operation: 'font-load',
						source: 'example',
						stage,
					})
				}
				return
			}

			await processFileForRequest(file, 'example', version, startedAt)
		},

		async processSystemFont(fontMetadata) {
			const startedAt = Date.now()
			const version = beginLoad()
			trackEvent('font-load-started', { source: 'system' })

			let file: File

			try {
				const blob = await fontMetadata.blob()
				file = new File([blob], `${fontMetadata.fullName}.ttf`, { type: blob.type || 'font/ttf' })
			} catch (error) {
				if (version === loadVersion) {
					reportFailure('system-font', error, {
						durationMs: Date.now() - startedAt,
						operation: 'font-load',
						source: 'system',
						stage: 'read-system-font-blob',
					})
				}
				return
			}

			await processFileForRequest(file, 'system', version, startedAt)
		},
	}
})

export const workspaceStore = new WorkspaceModel()

export const selectionStore = workspaceStore.selection
export const generatorStore = workspaceStore.generator
