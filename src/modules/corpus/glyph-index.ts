import { URLS } from '@/common/config'

export interface GlyphMeta {
	codePoint: number
	char: string
	unicode: string
	script: string | null
	category: string | null
	subCategory: string | null
}

const FORMAT_VERSION = 1
const HEADER_SIZE = 12
const MAGIC = [0x54, 0x47, 0x4c, 0x49] as const
const NULL_SCRIPT = 0x3f
const NULL_CATEGORY = 0x07
const NULL_SUBCATEGORY = 0x1f
const RANGE_RECORD_SIZE = 7

/**
 * Parses the binary glyph index file.
 * Provides O(log n) lookup of metadata.
 *
 * @example
 * ```ts
 * const index = await GlyphIndex.initialize()
 * const meta  = index.lookup(0x0410)
 * // → { script: 'cyrillic', category: 'Letter', ... }
 * ```
 */
export class GlyphIndex {
	private buf: Uint8Array
	private dataStart: number
	private rangeCount: number
	private scriptNames: string[]
	private categoryNames: string[]
	private subCatNames: string[]

	private constructor(
		buf: Uint8Array,
		dataStart: number,
		rangeCount: number,
		scriptNames: string[],
		categoryNames: string[],
		subCatNames: string[],
	) {
		this.buf = buf
		this.dataStart = dataStart
		this.rangeCount = rangeCount
		this.scriptNames = scriptNames
		this.categoryNames = categoryNames
		this.subCatNames = subCatNames
	}

	static async initialize(): Promise<GlyphIndex> {
		const res = await fetch(URLS.GLYPH_INDEX)

		if (!res.ok) {
			throw new Error(`Failed to load glyph index: ${res.status}`)
		}

		const ab = await res.arrayBuffer()
		const buf = new Uint8Array(ab)
		if (
			buf.length < HEADER_SIZE ||
			MAGIC.some((byte, index) => buf[index] !== byte) ||
			buf[4] !== FORMAT_VERSION
		) {
			throw new Error('Unsupported glyph index format')
		}

		const view = new DataView(ab)
		const scriptCount = buf[5]
		const catCount = buf[6]
		const subCatCount = buf[7]
		const rangeCount = view.getUint32(8, true)

		let pos = HEADER_SIZE
		const decoder = new TextDecoder()
		const readStrings = (count: number): string[] => {
			const array: string[] = []

			for (let i = 0; i < count; i++) {
				let end = pos
				while (end < buf.length && buf[end] !== 0) end++
				if (end === buf.length) throw new Error('Truncated glyph index dictionary')
				array.push(decoder.decode(buf.subarray(pos, end)))
				pos = end + 1
			}

			return array
		}

		const scriptNames = readStrings(scriptCount)
		const categoryNames = readStrings(catCount)
		const subCatNames = readStrings(subCatCount)
		if (buf.length !== pos + rangeCount * RANGE_RECORD_SIZE) {
			throw new Error('Invalid glyph index length')
		}

		return new GlyphIndex(buf, pos, rangeCount, scriptNames, categoryNames, subCatNames)
	}

	lookup(cp: number): GlyphMeta | null {
		const off = this.binarySearch(cp)
		if (off < 0) return null
		return this.readRecord(cp, off)
	}

	lookupMany(cps: number[]): Map<number, GlyphMeta> {
		const result = new Map<number, GlyphMeta>()
		for (const cp of cps) {
			const off = this.binarySearch(cp)
			if (off >= 0) result.set(cp, this.readRecord(cp, off))
		}
		return result
	}

	private binarySearch(cp: number): number {
		const { buf, dataStart, rangeCount } = this

		let lo = 0,
			hi = rangeCount - 1

		while (lo <= hi) {
			const mid = (lo + hi) >>> 1
			const off = dataStart + mid * RANGE_RECORD_SIZE
			const start = buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16)
			const end = start + buf[off + 3] + (buf[off + 4] << 8)
			if (cp < start) hi = mid - 1
			else if (cp > end) lo = mid + 1
			else return off
		}

		return -1
	}

	private readRecord(codePoint: number, off: number): GlyphMeta {
		const { buf, scriptNames, categoryNames, subCatNames } = this

		const metadata = buf[off + 5] | (buf[off + 6] << 8)
		const scriptId = metadata & 0x3f
		const catId = (metadata >> 6) & 0x07
		const subCatId = (metadata >> 9) & 0x1f

		return {
			category: catId === NULL_CATEGORY ? null : categoryNames[catId],
			char: String.fromCodePoint(codePoint),
			codePoint,
			script: scriptId === NULL_SCRIPT ? null : scriptNames[scriptId],
			subCategory: subCatId === NULL_SUBCATEGORY ? null : subCatNames[subCatId],
			unicode: `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
		}
	}
}
