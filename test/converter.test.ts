import { deepStrictEqual, rejects } from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import {
	isUnsupportedFontError,
	toSfnt,
	toWoff2,
	UnsupportedFontError,
} from '../src/modules/engine/converter'

const PUBLIC_DIR = new URL('../public/', import.meta.url)

async function readPublicAsset(name: string) {
	return new Uint8Array(await readFile(new URL(name, PUBLIC_DIR)))
}

async function withWoff2Fetch<T>(run: () => Promise<T>): Promise<T> {
	const originalFetch = globalThis.fetch
	globalThis.fetch = async () =>
		new Response(await readPublicAsset('woff2.wasm'), {
			headers: { 'Content-Type': 'application/wasm' },
		})

	try {
		return await run()
	} finally {
		globalThis.fetch = originalFetch
	}
}

test('round-trips WOFF2 through the standalone WASM codec', async () => {
	const woff2 = await readPublicAsset('martian-mono.woff2')
	const sfnt = await withWoff2Fetch(() => toSfnt(woff2))
	const rebuiltWoff2 = await toWoff2(sfnt)
	const rebuiltSfnt = await toSfnt(rebuiltWoff2)

	deepStrictEqual(new TextDecoder().decode(rebuiltWoff2.subarray(0, 4)), 'wOF2')
	deepStrictEqual(rebuiltSfnt, sfnt)
})

test('rejects legacy Mac TrueType fonts', async () => {
	// 'true', legacy Mac TrueType signature
	const bytes = new Uint8Array([0x74, 0x72, 0x75, 0x65, 0, 0, 0, 0])

	await rejects(
		() => toSfnt(bytes),
		(error: unknown) => {
			deepStrictEqual(isUnsupportedFontError(error), true)
			if (!(error instanceof UnsupportedFontError)) return false
			deepStrictEqual(error.reason, 'mac-truetype')
			return true
		},
	)
})

test('rejects font collections', async () => {
	// 'ttcf', TrueType/OpenType font collection
	const bytes = new Uint8Array([0x74, 0x74, 0x63, 0x66, 0, 0, 0, 0])

	await rejects(
		() => toSfnt(bytes),
		(error: unknown) => {
			deepStrictEqual(isUnsupportedFontError(error), true)
			if (!(error instanceof UnsupportedFontError)) return false
			deepStrictEqual(error.reason, 'font-collection')
			return true
		},
	)
})
