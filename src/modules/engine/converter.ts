import { compress, decompress } from 'woff2-encoder'

export const FONT_FORMATS = {
	SFNT: 'sfnt',
	WOFF: 'woff',
	WOFF2: 'woff2',
} as const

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

function detectFormat(data: Uint8Array): string {
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
	const signature = view.getUint32(0)

	if (signature === 0x774f4632) return FONT_FORMATS.WOFF2
	if (signature === 0x774f4646) return FONT_FORMATS.WOFF
	if (signature === 0x00010000 || signature === 0x4f54544f) return FONT_FORMATS.SFNT

	if (signature === 0x74727565) throw unsupportedFontError('mac-truetype')
	if (signature === 0x74746366) throw unsupportedFontError('font-collection')

	throw new Error('Unrecognized font signature')
}

export async function convert(
	input: ArrayBuffer | Uint8Array,
	toFormat: string,
): Promise<Uint8Array> {
	const buffer = input instanceof Uint8Array ? input : new Uint8Array(input)
	const fromFormat = detectFormat(buffer)

	if (fromFormat === toFormat) return buffer

	let sfntBuffer: Uint8Array = buffer

	if (fromFormat === FONT_FORMATS.WOFF2) {
		sfntBuffer = await decompress(buffer)
	} else if (fromFormat === FONT_FORMATS.WOFF) {
		throw new Error('WOFF1 not supported in browser')
	}

	if (toFormat === FONT_FORMATS.WOFF2) {
		return await compress(sfntBuffer)
	}

	return sfntBuffer
}
