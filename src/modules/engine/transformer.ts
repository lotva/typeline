// Based on: https://github.com/papandreou/subset-font/blob/master/index.js

import pLimit from 'p-limit'

import { URLS } from '@/common/config'

import { toSfnt, toWoff2, type FontFormat } from './converter'
import { FontCapacityError } from './errors'

type VariationAxisRange = {
	min: number
	max: number
	default?: number
}

export type VariationAxes = Record<string, number | VariationAxisRange>

export interface SubsetOptions {
	targetFormat?: FontFormat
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

let initPromise: Promise<HbCache> | null = null

function getHbInstance() {
	return (initPromise ??= loadHarfbuzz(URLS.HARFBUZZ_WASM).catch((error) => {
		initPromise = null
		throw error
	}))
}

export async function subsetFont(
	originalFontBuffer: ArrayBuffer | Uint8Array,
	codePoints: number[],
	options: SubsetOptions = {},
): Promise<Uint8Array> {
	const {
		targetFormat = 'woff2',
		preserveNameIds = [],
		variationAxes = {},
		noLayoutClosure = false,
		dropFeatures = [],
		dropTables = [],
	} = options

	const text = codePointsToString(codePoints)

	const { exports: hb, heapu8 } = await getHbInstance()

	const fontData = await toSfnt(originalFontBuffer)

	const input = hb.hb_subset_input_create_or_fail()
	if (input === 0) throw new FontCapacityError()

	let fontPtr = 0
	let face = 0
	try {
		fontPtr = hb.malloc(fontData.byteLength)
		if (fontPtr === 0) throw new FontCapacityError()

		heapu8.set(fontData, fontPtr)

		const blob = hb.hb_blob_create(fontPtr, fontData.byteLength, 2, 0, 0)
		if (blob === 0) throw new FontCapacityError()

		try {
			face = hb.hb_face_create(blob, 0)
		} finally {
			hb.hb_blob_destroy(blob)
		}
		if (face === 0) throw new FontCapacityError()

		const layoutFeatures = hb.hb_subset_input_set(input, 6)
		hb.hb_set_clear(layoutFeatures)
		hb.hb_set_invert(layoutFeatures)

		for (const feature of dropFeatures) {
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

		let subsetResult: Uint8Array
		try {
			const resultBlob = hb.hb_face_reference_blob(subsetFace)
			if (resultBlob === 0) throw new FontCapacityError()

			try {
				const offset = hb.hb_blob_get_data(resultBlob, 0)
				const length = hb.hb_blob_get_length(resultBlob)

				subsetResult = heapu8.slice(offset, offset + length)
			} finally {
				hb.hb_blob_destroy(resultBlob)
			}
		} finally {
			hb.hb_face_destroy(subsetFace)
		}

		return targetFormat === 'woff2' ? await toWoff2(subsetResult) : subsetResult
	} finally {
		hb.hb_subset_input_destroy(input)
		if (face !== 0) hb.hb_face_destroy(face)
		if (fontPtr !== 0) hb.free(fontPtr)
	}
}

const limiter = pLimit(1)

export const subset = (...args: Parameters<typeof subsetFont>) => limiter(() => subsetFont(...args))
