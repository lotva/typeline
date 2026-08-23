import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontData } from '../src/modules/corpus/types'
import type { FontMeta } from '../src/modules/engine'

import { WorkspaceModel } from '../src/modules/root/model/workspace'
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

test('shows an error when a font cannot be opened', async () => {
	using workspace = new WorkspaceModel({
		generator: idleTransformer(),
		getFontAnalyzer: async () => ({
			analyze: async () => fontDataFixture,
			getMeta: async () => {
				throw new Error('bad font')
			},
		}),
	})

	await workspace.processFile(fileFromBytes('broken.ttf'))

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

	await workspace.processFile(fileFromBytes('ok.ttf'))
	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontData.value !== null, true)
	deepStrictEqual(workspace.fontName.value, 'ok-subset.woff2')

	const previousData = workspace.fontData.value
	const previousUrl = workspace.fontUrl.value

	shouldFail = true
	await workspace.processFile(fileFromBytes('bad.ttf'))

	deepStrictEqual(workspace.failure.value, 'font-replacement')
	deepStrictEqual(workspace.fontData.value, previousData)
	deepStrictEqual(workspace.fontUrl.value, previousUrl)
	deepStrictEqual(workspace.fontName.value, 'ok-subset.woff2')
})

test('clears the previous error after opening a valid font', async () => {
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

	await workspace.processFile(fileFromBytes('bad.ttf'))
	deepStrictEqual(workspace.failure.value, 'font-processing')

	shouldFail = false
	await workspace.processFile(fileFromBytes('ok.ttf'))

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontData.value !== null, true)
})

test('shows an error when the example font cannot be fetched', async () => {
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

test('shows an error when a system font blob cannot be read', async () => {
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

test('ignores a stale failed load after a newer successful one', async () => {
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

	const slow = workspace.processFile(fileFromBytes('slow.ttf', new Uint8Array([1, 0, 0, 0])))
	await workspace.processFile(fileFromBytes('fast.ttf', new Uint8Array([2, 0, 0, 0])))

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontName.value, 'fast-subset.woff2')
	deepStrictEqual(workspace.isAnalyzing.value, false)

	releaseSlow?.()
	await slow

	deepStrictEqual(workspace.failure.value, null)
	deepStrictEqual(workspace.fontName.value, 'fast-subset.woff2')
	deepStrictEqual(workspace.isAnalyzing.value, false)
})
