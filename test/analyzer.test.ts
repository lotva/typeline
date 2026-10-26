import { deepStrictEqual } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { getFontMeta } from '../src/modules/engine/analyzer'

const PUBLIC_DIR = new URL('../public/', import.meta.url)

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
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
		contextualAlternates?.examples.some((example) => example.length > 1),
		true,
	)

	deepStrictEqual(meta.namedInstances, [
		{ coordinates: { wght: 400 }, name: 'Regular' },
		{ coordinates: { wght: 500 }, name: 'Medium' },
		{ coordinates: { wght: 600 }, name: 'SemiBold' },
		{ coordinates: { wght: 700 }, name: 'Bold' },
	])
})
