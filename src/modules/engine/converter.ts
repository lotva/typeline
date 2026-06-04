import { compress, decompress } from 'woff2-encoder'

export const FONT_FORMATS = {
	SFNT: 'sfnt',
	WOFF: 'woff',
	WOFF2: 'woff2',
} as const

function detectFormat(data: Uint8Array): string {
	const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
	const signature = view.getUint32(0)

	if (signature === 0x774f4632) return FONT_FORMATS.WOFF2
	if (signature === 0x774f4646) return FONT_FORMATS.WOFF
	if (signature === 0x00010000 || signature === 0x4f54544f || signature === 0x74727565) {
		return FONT_FORMATS.SFNT
	}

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
		const result = await decompress(buffer)
		sfntBuffer = result
	} else if (fromFormat === FONT_FORMATS.WOFF) {
		throw new Error('WOFF1 not supported in browser')
	}

	if (toFormat === FONT_FORMATS.WOFF2) {
		return await compress(sfntBuffer)
	}

	return sfntBuffer
}
