import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontData } from '../src/modules/corpus/types'
import type { FontMeta } from '../src/modules/engine'

import { syncSettingsStorage } from '../src/modules/root/lib/persistence'
import { WorkspaceModel } from '../src/modules/root/model/workspace'
import { waitFor } from './helpers/wait-for.ts'
import './silence-console-error.ts'

const fontDataFixture: FontData = {
	glyphGroups: [
		{
			glyphs: [
				{
					category: null,
					char: 'A',
					codePoint: 0x41,
					script: null,
					subCategory: null,
					unicode: 'U+41',
				},
			],
			label: 'Latin',
		},
	],
	presets: [],
	scriptGroups: [],
}

const fontMetaFixture: FontMeta = {
	codePoints: [0x41],
	familyName: 'Fixture',
	fileSize: 4,
	format: 'TTF',
	fullName: 'Fixture Regular',
	isVariable: false,
	layoutFeatures: [],
	namedInstances: [],
	style: 'normal',
	subfamilyName: 'Regular',
	variableAxes: [],
	weight: 400,
	width: 100,
}

function idleTransformer() {
	return {
		cancelTransform() {},
		getFontTransformer: async () => ({
			processFile: async () => new Uint8Array([1, 2, 3]),
		}),
	}
}

function fileFromBytes(name: string, bytes = new Uint8Array([0, 1, 0, 0])) {
	return new File([bytes], name, { type: 'font/ttf' })
}

function fontDataFor(codePoint: number): FontData {
	const char = String.fromCodePoint(codePoint)

	return {
		glyphGroups: [
			{
				glyphs: [
					{
						category: 'Letter',
						char,
						codePoint,
						script: 'latin',
						subCategory: null,
						unicode: `U+${codePoint.toString(16).toUpperCase()}`,
					},
				],
				label: 'Latin',
			},
		],
		presets: [],
		scriptGroups: [
			{
				allLangs: [
					{
						id: 'en_Latn',
						isTop: true,
						label: 'English',
						population: 0,
						subsetCPs: new Set([codePoint]),
						supported: true,
						topPreset: 'Latin',
					},
				],
				presetId: 'Latin',
				showAll: true,
				topLangs: [],
				totalSupported: 1,
			},
		],
	}
}

test('opens a font and prepares a subset', async () => {
	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => fontMetaFixture,
		}),
	})

	await workspace.processFile(fileFromBytes('family.ttf'), 'file-picker')
	await waitFor(() => workspace.generator.result.value !== null, 'the initial subset result')

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontMeta.value, fontMetaFixture)
	deepStrictEqual(workspace.fontName.value, 'family-subset.woff2')
	deepStrictEqual(workspace.sourceName.value, 'family.ttf')
	deepStrictEqual([...workspace.selection.activeCodePoints.value], [0x41])
	deepStrictEqual([...workspace.generator.result.value!], [1, 2, 3])
})

test('regenerates the subset when a variable axis is constrained', async () => {
	const received: Array<Record<string, unknown>> = []
	using workspace = new WorkspaceModel({
		generator: {
			cancelTransform() {},
			getFontTransformer: async () => ({
				processFile: async (_buffer, _codePoints, options) => {
					received.push(options?.variationAxes ?? {})
					return new Uint8Array([received.length])
				},
			}),
		},
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => ({
				...fontMetaFixture,
				isVariable: true,
				variableAxes: [{ default: 400, max: 700, min: 350, name: 'Weight', tag: 'wght' }],
			}),
		}),
	})

	await workspace.processFile(fileFromBytes('variable.ttf'), 'file-picker')
	await waitFor(() => received.length === 1, 'the initial variable-font subset')
	workspace.variation.setRange('wght', [500, 600])
	await waitFor(() => received.length === 2, 'the constrained-axis subset')
	deepStrictEqual(received[1], { wght: { default: 500, max: 600, min: 500 } })

	const beforePin = received.length
	workspace.variation.setRange('wght', [550, 550])
	await waitFor(() => received.length === beforePin + 1, 'the single-value axis subset')
	deepStrictEqual(received.at(-1), { wght: 550 })
})

test('rejects an unreadable first font', async () => {
	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => {
				throw new Error('bad font')
			},
		}),
	})

	await workspace.processFile(fileFromBytes('broken.ttf'), 'file-picker')

	deepStrictEqual(workspace.failure.value, 'font-processing')
	deepStrictEqual(workspace.fontData.value, null)
})

test('keeps the current font when its replacement is invalid', async () => {
	let shouldFail = false

	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => {
				if (shouldFail) throw new Error('second file broken')
				return fontMetaFixture
			},
		}),
	})

	await workspace.processFile(fileFromBytes('ok.ttf'), 'file-picker')
	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontData.value !== null, true)
	deepStrictEqual(workspace.fontName.value, 'ok-subset.woff2')

	const previousData = workspace.fontData.value
	const previousUrl = workspace.fontUrl.value

	shouldFail = true
	await workspace.processFile(fileFromBytes('bad.ttf'), 'file-picker')

	deepStrictEqual(workspace.failure.value, 'font-replacement')
	deepStrictEqual(workspace.fontData.value, previousData)
	deepStrictEqual(workspace.fontUrl.value, previousUrl)
	deepStrictEqual(workspace.fontName.value, 'ok-subset.woff2')
})

test('opens a valid font after a failed attempt', async () => {
	let shouldFail = true

	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => {
				if (shouldFail) throw new Error('first file broken')
				return fontMetaFixture
			},
		}),
	})

	await workspace.processFile(fileFromBytes('bad.ttf'), 'file-picker')
	deepStrictEqual(workspace.failure.value, 'font-processing')

	shouldFail = false
	await workspace.processFile(fileFromBytes('ok.ttf'), 'file-picker')

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontData.value !== null, true)
})

test('shows an error when the example font is unavailable', async () => {
	using workspace = new WorkspaceModel({
		fetch: async () => new Response(null, { status: 404 }),
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => fontMetaFixture,
		}),
	})

	await workspace.loadExampleFont()

	deepStrictEqual(workspace.failure.value, 'example-loading')
})

test('shows an error when the browser cannot read a system font', async () => {
	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => fontMetaFixture,
		}),
	})

	await workspace.processSystemFont({
		blob: async () => {
			throw new Error('blob denied')
		},
		fullName: 'System Sans',
	})

	deepStrictEqual(workspace.failure.value, 'system-font')
})

test('keeps the latest system font when blobs finish out of order', async () => {
	let releaseSlowBlob: ((blob: Blob) => void) | undefined
	const slowBlob = new Promise<Blob>((resolve) => {
		releaseSlowBlob = resolve
	})

	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => fontMetaFixture,
		}),
	})

	const slow = workspace.processSystemFont({
		blob: () => slowBlob,
		fullName: 'Slow System Font',
	})
	await workspace.processSystemFont({
		blob: async () => new Blob([new Uint8Array([0, 1, 0, 0])]),
		fullName: 'Fast System Font',
	})

	releaseSlowBlob?.(new Blob([new Uint8Array([0, 1, 0, 0])]))
	await slow

	deepStrictEqual(workspace.sourceName.value, 'Fast System Font.ttf')
	deepStrictEqual(workspace.failure.value, null)
})

test('reports errors thrown while initializing a loaded font', async () => {
	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => fontMetaFixture,
		}),
	})

	workspace.selection.initialize = () => {
		throw new Error('selection initialization failed')
	}

	await workspace.processFile(fileFromBytes('fixture.ttf'), 'file-picker')

	deepStrictEqual(workspace.failure.value, 'font-processing')
	deepStrictEqual(workspace.isAnalyzing.value, false)
})

test('keeps the last chosen font when files finish out of order', async () => {
	let releaseSlow: (() => void) | undefined
	const slowGate = new Promise<void>((resolve) => {
		releaseSlow = resolve
	})

	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async (buffer) => {
				const bytes = new Uint8Array(buffer)
				if (bytes[0] === 1) {
					await slowGate
					throw new Error('stale failure')
				}
				return fontMetaFixture
			},
		}),
	})

	const slow = workspace.processFile(
		fileFromBytes('slow.ttf', new Uint8Array([1, 0, 0, 0])),
		'file-picker',
	)
	await workspace.processFile(
		fileFromBytes('fast.ttf', new Uint8Array([2, 0, 0, 0])),
		'file-picker',
	)

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontName.value, 'fast-subset.woff2')
	deepStrictEqual(workspace.isAnalyzing.value, false)

	releaseSlow?.()
	await slow

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontName.value, 'fast-subset.woff2')
	deepStrictEqual(workspace.isAnalyzing.value, false)
})

test('keeps the language selection when another font is opened', async () => {
	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async ([codePoint]) => fontDataFor(codePoint),
			getMeta: async (buffer) => {
				const codePoint = new Uint8Array(buffer)[0]
				return { ...fontMetaFixture, codePoints: [codePoint] }
			},
		}),
	})

	await workspace.processFile(fileFromBytes('first.ttf', new Uint8Array([0x41])), 'file-picker')
	workspace.selection.reset()
	workspace.selection.toggleLanguage('en_Latn')

	deepStrictEqual([...workspace.selection.activeCodePoints.value], [0x41])

	await workspace.processFile(fileFromBytes('second.ttf', new Uint8Array([0x42])), 'file-picker')

	deepStrictEqual([...workspace.selection.selectedLanguages.value], ['en_Latn'])
	deepStrictEqual([...workspace.selection.activeCodePoints.value], [0x42])
	deepStrictEqual(workspace.fontName.value, 'second-subset.woff2')
})

test('restores feature choices before a font opens and applies them to subsetting', async (t) => {
	const received: string[][] = []
	using workspace = new WorkspaceModel({
		generator: {
			cancelTransform() {},
			getFontTransformer: async () => ({
				processFile: async (_buffer, _codePoints, options) => {
					received.push(options?.dropFeatures ?? [])
					return new Uint8Array([1])
				},
			}),
		},
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => ({
				...fontMetaFixture,
				layoutFeatures: ['liga', 'kern', 'salt'].map((tag) => ({
					context: null,
					defaultState: tag === 'kern' ? ('fixed' as const) : ('on' as const),
					examples: [],
					lang: null,
					language: null,
					name: tag,
					script: 'latn',
					tag,
				})),
			}),
		}),
	})
	t.after(
		syncSettingsStorage(workspace, {
			getItem: (key) => (key === 'typeline.layout-features-settings.v1' ? '["liga","kern"]' : null),
			setItem() {},
		}),
	)

	await workspace.processFile(fileFromBytes('features.ttf'), 'file-picker')
	await waitFor(() => workspace.generator.result.value !== null, 'the restored-feature subset')

	deepStrictEqual([...workspace.layoutFeatures.selected.value], ['kern', 'salt'])
	deepStrictEqual(workspace.layoutFeatures.dropFeatures.value, ['liga'])
	deepStrictEqual(received, [['liga']])
})
