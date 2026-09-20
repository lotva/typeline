import { URLS } from '@/common/config'

import createWoff2Module from './woff2-adapter.min.js'

export type FontInput = ArrayBuffer | Uint8Array

export type FontFormat = 'sfnt' | 'woff2'

type Woff2Module = Awaited<ReturnType<typeof createWoff2Module>>

export const UNSUPPORTED_FONT_REASONS = [
	'mac-truetype',
	'font-collection',
	'missing-os2',
	'empty-cmap',
] as const

export type UnsupportedFontReason = (typeof UNSUPPORTED_FONT_REASONS)[number]

const UNSUPPORTED_FONT_MESSAGE = new RegExp(
	`^Unsupported font: (${UNSUPPORTED_FONT_REASONS.join('|')})$`,
)

function isUnsupportedFontReason(value: string): value is UnsupportedFontReason {
	return (UNSUPPORTED_FONT_REASONS as readonly string[]).includes(value)
}

export class UnsupportedFontError extends Error {
	readonly reason: UnsupportedFontReason

	constructor(reason: UnsupportedFontReason) {
		super(`Unsupported font: ${reason}`)
		this.name = 'UnsupportedFontError'
		this.reason = reason
	}
}

export function unsupportedFontError(reason: UnsupportedFontReason): UnsupportedFontError {
	return new UnsupportedFontError(reason)
}

export function isUnsupportedFontError(error: unknown): error is UnsupportedFontError {
	return getUnsupportedFontReason(error) !== null
}

export function getUnsupportedFontReason(error: unknown): UnsupportedFontReason | null {
	if (error instanceof UnsupportedFontError) return error.reason
	if (!(error instanceof Error) || error.name !== 'UnsupportedFontError') return null

	const match = UNSUPPORTED_FONT_MESSAGE.exec(error.message)
	if (!match) return null

	const reason = match[1]
	if (!isUnsupportedFontReason(reason)) return null

	return reason
}

function asUint8Array(input: FontInput): Uint8Array {
	return input instanceof Uint8Array ? input : new Uint8Array(input)
}

function detectFontFormat(data: Uint8Array): FontFormat {
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
	const signature = view.getUint32(0)

	if (signature === 0x774f4632) return 'woff2'
	if (signature === 0x00010000 || signature === 0x4f54544f) return 'sfnt'

	if (signature === 0x774f4646) throw new Error('WOFF1 not supported in browser')
	if (signature === 0x74727565) throw unsupportedFontError('mac-truetype')
	if (signature === 0x74746366) throw unsupportedFontError('font-collection')

	throw new Error('Unrecognized font signature')
}

let woff2Cache: Woff2Module | null = null
let woff2Promise: Promise<Woff2Module> | null = null

async function loadWoff2(wasmUrl: string): Promise<Woff2Module> {
	if (woff2Cache) return woff2Cache

	const response = await fetch(wasmUrl)
	if (!response.ok) throw new Error(`Failed to fetch WASM from ${wasmUrl}`)

	const wasmBinary = await response.arrayBuffer()
	const module = await createWoff2Module({ wasmBinary })
	woff2Cache = module
	return module
}

function getWoff2() {
	return (woff2Promise ??= loadWoff2(URLS.WOFF2_WASM).catch((error) => {
		woff2Promise = null
		throw error
	}))
}

/** WOFF2 or SFNT → SFNT. */
export async function toSfnt(input: FontInput): Promise<Uint8Array> {
	const buffer = asUint8Array(input)
	const format = detectFontFormat(buffer)
	if (format === 'sfnt') return buffer

	const woff2 = await getWoff2()
	const result = woff2.decompress(buffer)
	if (!result) throw new Error('Failed to decompress the font data.')
	return Uint8Array.from(result)
}

/** SFNT → WOFF2. */
export async function toWoff2(sfnt: Uint8Array): Promise<Uint8Array> {
	const woff2 = await getWoff2()
	const result = woff2.compress(sfnt)
	if (!result) throw new Error('Failed to compress the font data.')
	return Uint8Array.from(result)
}
