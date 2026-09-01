import { deepStrictEqual } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { getFontMeta } from '../src/modules/engine/analyzer'

const PUBLIC_DIR = new URL('../public/', import.meta.url)

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
}

test('reads the characters and metadata from a WOFF2 font', async () => {
	const buffer = await readPublicAsset('martian-mono.woff2')
	const meta = await getFontMeta(buffer)

	deepStrictEqual(meta.format, 'WOFF2')
	deepStrictEqual(meta.familyName, 'Martian Mono SemiExpanded')
	deepStrictEqual(meta.codePoints.length > 0, true)
	deepStrictEqual(meta.codePoints.includes('A'.codePointAt(0)!), true)
	deepStrictEqual(meta.codePoints.includes('a'.codePointAt(0)!), true)
})
