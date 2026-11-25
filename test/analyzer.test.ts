import type { CmapTable } from 'lib-font'

import { deepStrictEqual, rejects } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { extractCodePoints, getFontMeta } from '../src/modules/engine/analyzer'

const PUBLIC_DIR = new URL('../public/', import.meta.url)
const FIXTURES_DIR = new URL('./fixtures/', import.meta.url)

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
}

async function readFixture(name: string) {
	return new Uint8Array(await readFile(new URL(name, FIXTURES_DIR)))
}

async function withPublicFetch<T>(run: () => Promise<T>): Promise<T> {
	const originalFetch = globalThis.fetch

	globalThis.fetch = async (input) => {
		const url =
			typeof input === 'string'
				? input
				: input instanceof URL
					? input.pathname
					: new URL(input.url).pathname
		const path = url.replace(/^\//, '')
		return new Response(await readPublicAsset(path))
	}

	try {
		return await run()
	} finally {
		globalThis.fetch = originalFetch
	}
}

test('reads the characters and metadata from a WOFF2 font', async () => {
	const buffer = await readPublicAsset('martian-mono.woff2')
	const meta = await withPublicFetch(() => getFontMeta(buffer))

	deepStrictEqual(meta.format, 'WOFF2')
	deepStrictEqual(meta.familyName, 'Martian Mono SemiExpanded')
	deepStrictEqual(meta.style, 'normal')
	deepStrictEqual(meta.codePoints.length > 0, true)
	deepStrictEqual(meta.codePoints.includes('A'.codePointAt(0)!), true)
	deepStrictEqual(meta.codePoints.includes('a'.codePointAt(0)!), true)

	const contextualAlternates = meta.layoutFeatures.find((feature) => feature.tag === 'calt')
	deepStrictEqual(contextualAlternates?.name, 'Contextual Alternates')
	deepStrictEqual(contextualAlternates?.defaultState, 'on')
	deepStrictEqual(
		contextualAlternates?.examples.some((example: string) => example.length > 1),
		true,
	)

	deepStrictEqual(meta.namedInstances, [
		{ coordinates: { wght: 400 }, name: 'Regular' },
		{ coordinates: { wght: 500 }, name: 'Medium' },
		{ coordinates: { wght: 600 }, name: 'SemiBold' },
		{ coordinates: { wght: 700 }, name: 'Bold' },
	])
})

test('extracts representative feature examples from Fira Code', async () => {
	const meta = await getFontMeta(await readFixture('fira-code.ttf'))
	const feature = (tag: string) => meta.layoutFeatures.find((item) => item.tag === tag)

	deepStrictEqual(feature('cv27')?.examples.slice(0, 2), ['[]', ']'])
	deepStrictEqual(feature('cv28')?.examples.slice(0, 2), ['{.', '.}'])
	deepStrictEqual(feature('ss06')?.examples[0], '\\')
	deepStrictEqual(feature('tnum')?.examples.slice(0, 2), ['1111 0000', '0123456789'])
})

test('finds mark-to-mark samples in Source Serif 4', async () => {
	const meta = await getFontMeta(await readFixture('source-serif-4.ttf'))
	const markToMark = meta.layoutFeatures.find((item) => item.tag === 'mkmk')
	const standardLigatures = meta.layoutFeatures.find((item) => item.tag === 'liga')
	const composition = meta.layoutFeatures.find((item) => item.tag === 'ccmp')

	deepStrictEqual(
		markToMark?.examples.some((example: string) => /^\p{L}\p{M}{2,}$/u.test(example)),
		true,
	)
	deepStrictEqual(standardLigatures?.examples[0], 'ffi')
	deepStrictEqual(
		composition?.examples.every((example: string) =>
			Array.from(example).some((character) => /\p{Script=Latin}/u.test(character)),
		),
		true,
	)
})

test('reads supplementary code points from a full-repertoire cmap', () => {
	const cmap: CmapTable = {
		encodingRecords: [
			{
				encodingID: 1,
				platformID: 3,
				table: { format: 4, segments: [{ endCode: 65, startCode: 65 }] },
			},
			{
				encodingID: 10,
				platformID: 3,
				table: {
					format: 12,
					groups: [{ endCharCode: 0x1f600, startCharCode: 0x1f600 }],
				},
			},
		],
	}

	deepStrictEqual(extractCodePoints(cmap), [0x1f600])
})

test('rejects TTC collections before cmap extraction', async () => {
	const collection = new Uint8Array([0x74, 0x74, 0x63, 0x66, 0, 0, 0, 0])

	await rejects(() => getFontMeta(collection), /font-collection/)
})
