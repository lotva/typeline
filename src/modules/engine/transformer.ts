// Based on: https://github.com/papandreou/subset-font/blob/master/index.js

import pLimit from 'p-limit'

import { URLS } from '../corpus/config'
import { convert, FONT_FORMATS } from './converter'

type VariationAxisRange = {
	min: number
	max: number
	default?: number
}

type VariationAxes = Record<string, number | VariationAxisRange>

export interface SubsetOptions {
	targetFormat?: 'sfnt' | 'woff' | 'woff2' | 'truetype'
	preserveNameIds?: number[]
	variationAxes?: VariationAxes
	noLayoutClosure?: boolean
	dropFeatures?: string[]
	dropTables?: string[]
}

interface HbCache {
	exports: any
	heapu8: Uint8Array
}

let hbCache: HbCache | null = null

function HB_TAG(str: string): number {
	return str.split('').reduce((a, ch) => (a << 8) + ch.charCodeAt(0), 0)
}

function codePointsToString(codePoints: Set<number> | number[]) {
	return [...codePoints].map((cp) => String.fromCodePoint(cp)).join('')
}

async function loadHarfbuzz(wasmUrl: string): Promise<HbCache> {
	if (hbCache) return hbCache

	const response = await fetch(wasmUrl)
	if (!response.ok) throw new Error(`Failed to fetch WASM from ${wasmUrl}`)

	const wasmBuffer = await response.arrayBuffer()
	const { instance } = await WebAssembly.instantiate(wasmBuffer)

	const exports = instance.exports

	// oxlint-disable-next-line typescript/no-unsafe-type-assertion
	const heapu8 = new Uint8Array((exports as any).memory.buffer as ArrayBuffer)

	hbCache = { exports, heapu8 }
	return hbCache
}

const initPromise = (async () => {
	try {
		return await loadHarfbuzz(URLS.HARFBUZZ_WASM)
	} catch (err) {
		console.error('HarfBuzz warmup failed:', err)
		throw err
	}
})()

async function getHbInstance() {
	return await initPromise
}

export async function subsetFont(
	originalFontBuffer: ArrayBuffer | Uint8Array,
	codePoints: number[],
	options: SubsetOptions = {},
): Promise<Uint8Array> {
	const {
		targetFormat = FONT_FORMATS.WOFF2,
		preserveNameIds = [],
		variationAxes = {},
		noLayoutClosure = false,
		dropFeatures = [],
		dropTables = [],
	} = options

	const text = codePointsToString(codePoints)

	const { exports: hb, heapu8 } = await getHbInstance()

	const fontData = await convert(originalFontBuffer, FONT_FORMATS.SFNT)

	const input = hb.hb_subset_input_create_or_fail()
	if (input === 0) throw new Error('HarfBuzz: Failed to create input')

	const fontPtr = hb.malloc(fontData.byteLength)
	heapu8.set(fontData, fontPtr)

	const blob = hb.hb_blob_create(fontPtr, fontData.byteLength, 2, 0, 0)
	const face = hb.hb_face_create(blob, 0)
	hb.hb_blob_destroy(blob)

	try {
		const layoutFeatures = hb.hb_subset_input_set(input, 6)
		hb.hb_set_clear(layoutFeatures)
		hb.hb_set_invert(layoutFeatures)

		for (const feature of dropFeatures) {
			if (feature.toLowerCase() === 'kern') continue
			hb.hb_set_del(layoutFeatures, HB_TAG(feature))
		}

		if (dropTables.length > 0) {
			const dropTablesSet = hb.hb_subset_input_set(input, 3)
			for (const table of dropTables) {
				if (table.toLowerCase() === 'kern') continue
				hb.hb_set_add(dropTablesSet, HB_TAG(table))
			}
		}

		if (preserveNameIds.length > 0) {
			const inputNameIds = hb.hb_subset_input_set(input, 4)
			preserveNameIds.forEach((id) => hb.hb_set_add(inputNameIds, id))
		}

		if (noLayoutClosure) {
			const currentFlags = hb.hb_subset_input_get_flags(input)
			hb.hb_subset_input_set_flags(input, currentFlags | 0x00000200)
		}

		const inputUnicodes = hb.hb_subset_input_unicode_set(input)
		for (const char of text) {
			const codePoint = char.codePointAt(0)
			if (codePoint !== undefined) hb.hb_set_add(inputUnicodes, codePoint)
		}

		for (const [axisName, value] of Object.entries(variationAxes)) {
			const tag = HB_TAG(axisName)
			if (typeof value === 'number') {
				hb.hb_subset_input_pin_axis_location(input, face, tag, value)
			} else if (value && typeof value === 'object') {
				hb.hb_subset_input_set_axis_range(
					input,
					face,
					tag,
					value.min,
					value.max,
					value.default ?? NaN,
				)
			}
		}

		const subsetFace = hb.hb_subset_or_fail(face, input)
		if (subsetFace === 0) throw new Error('HarfBuzz: Subsetting failed')

		try {
			const resultBlob = hb.hb_face_reference_blob(subsetFace)
			const offset = hb.hb_blob_get_data(resultBlob, 0)
			const length = hb.hb_blob_get_length(resultBlob)

			const subsetResult = heapu8.slice(offset, offset + length)

			hb.hb_blob_destroy(resultBlob)
			hb.hb_face_destroy(subsetFace)

			return await convert(subsetResult, targetFormat)
		} catch (e) {
			if (subsetFace !== 0) hb.hb_face_destroy(subsetFace)
			throw e
		}
	} finally {
		hb.hb_subset_input_destroy(input)
		hb.hb_face_destroy(face)
		hb.free(fontPtr)
	}
}

const limiter = pLimit(1)

export const subset = (...args: Parameters<typeof subsetFont>) => limiter(() => subsetFont(...args))
