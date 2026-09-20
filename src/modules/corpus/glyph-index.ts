import { URLS } from '@/common/config'

export interface GlyphMeta {
	codePoint: number
	char: string
	unicode: string
	script: string | null
	category: string | null
	subCategory: string | null
}

const NO_VALUE = 0xff
const RECORD_SIZE = 6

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
	private recordCount: number
	private scriptNames: string[]
	private categoryNames: string[]
	private subCatNames: string[]

	private constructor(
		buf: Uint8Array,
		dataStart: number,
		recordCount: number,
		scriptNames: string[],
		categoryNames: string[],
		subCatNames: string[],
	) {
		this.buf = buf
		this.dataStart = dataStart
		this.recordCount = recordCount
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

		const view = new DataView(ab)
		const scriptCount = view.getUint16(0, true)
		const catCount = view.getUint16(2, true)
		const subCatCount = view.getUint16(4, true)
		const recordCount = view.getUint32(8, true)

		let pos = 12
		const readStrings = (count: number): string[] => {
			const array: string[] = []

			for (let i = 0; i < count; i++) {
				let end = pos
				while (buf[end] !== 0) end++
				array.push(new TextDecoder().decode(buf.subarray(pos, end)))
				pos = end + 1
			}

			return array
		}

		const scriptNames = readStrings(scriptCount)
		const categoryNames = readStrings(catCount)
		const subCatNames = readStrings(subCatCount)

		return new GlyphIndex(buf, pos, recordCount, scriptNames, categoryNames, subCatNames)
	}

	lookup(cp: number): GlyphMeta | null {
		const off = this._bsearch(cp)
		if (off < 0) return null
		return this._readRecord(cp, off)
	}

	lookupMany(cps: number[]): Map<number, GlyphMeta> {
		const result = new Map<number, GlyphMeta>()
		for (const cp of cps) {
			const off = this._bsearch(cp)
			if (off >= 0) result.set(cp, this._readRecord(cp, off))
		}
		return result
	}

	private _bsearch(cp: number): number {
		const { buf, dataStart, recordCount } = this

		let lo = 0,
			hi = recordCount - 1

		while (lo <= hi) {
			const mid = (lo + hi) >>> 1
			const off = dataStart + mid * RECORD_SIZE
			const c = buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16)
			if (c === cp) return off
			if (c < cp) lo = mid + 1
			else hi = mid - 1
		}

		return -1
	}

	private _readRecord(codePoint: number, off: number): GlyphMeta {
		const { buf, scriptNames, categoryNames, subCatNames } = this

		const scriptId = buf[off + 3]
		const catId = buf[off + 4]
		const subCatId = buf[off + 5]

		return {
			category: catId === NO_VALUE ? null : categoryNames[catId],
			char: String.fromCodePoint(codePoint),
			codePoint: codePoint,
			script: scriptId === NO_VALUE ? null : scriptNames[scriptId],
			subCategory: subCatId === NO_VALUE ? null : subCatNames[subCatId],
			unicode: `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
		}
	}
}
