import type { CmapTable, ClassDefinition, CoverageTable } from 'lib-font'

const cmapGlyphCache = new WeakMap<object, number[]>()

export function unicodeForGlyph(
	cmap: CmapTable | null | undefined,
	glyphId: number,
	cache: Map<number, string | null>,
) {
	if (cache.has(glyphId)) return cache.get(glyphId) ?? null
	const character = cmap?.reverse?.(glyphId)?.unicode ?? null
	cache.set(glyphId, character)
	return character
}

export function glyphsFromCoverage(coverage: CoverageTable | undefined, limit = 80): number[] {
	if (coverage?.glyphArray) return coverage.glyphArray.slice(0, limit)
	if (!coverage?.rangeRecords) return []

	const glyphs: number[] = []
	for (const { startGlyphID, endGlyphID } of coverage.rangeRecords) {
		for (let glyphId = startGlyphID; glyphId <= endGlyphID && glyphs.length < limit; glyphId++) {
			glyphs.push(glyphId)
		}
		if (glyphs.length >= limit) break
	}
	return glyphs
}

export function mappedCharacters(
	glyphIds: number[],
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
) {
	return glyphIds.flatMap((glyphId) => {
		const character = unicodeForGlyph(cmap, glyphId, cache)
		return character && character.codePointAt(0) !== 0 ? [character] : []
	})
}

export function glyphsInClass(
	classDefinition: ClassDefinition,
	classId: number,
	candidates: number[] = [],
) {
	const glyphs: number[] = []
	if (classId === 0) {
		for (const glyphId of candidates) {
			if (classOfGlyph(classDefinition, glyphId) !== 0) continue
			glyphs.push(glyphId)
			if (glyphs.length >= 80) break
		}

		return glyphs
	}

	if (classDefinition.classFormat === 1) {
		for (let index = 0; index < classDefinition.glyphCount && glyphs.length < 80; index++) {
			if (classDefinition.classValueArray[index] === classId) {
				glyphs.push(classDefinition.startGlyphID + index)
			}
		}

		return glyphs
	}

	if (classDefinition.classFormat === 2) {
		for (const record of classDefinition.classRangeRecords) {
			if (record.class !== classId) continue

			for (
				let glyphId = record.startGlyphID;
				glyphId <= record.endGlyphID && glyphs.length < 80;
				glyphId++
			) {
				glyphs.push(glyphId)
			}
			if (glyphs.length >= 80) return glyphs
		}
	}

	return glyphs
}

export function readClassDefinition(data: DataView, offset: number): ClassDefinition {
	const format = data.getUint16(offset)

	if (format === 1) {
		const startGlyphID = data.getUint16(offset + 2)
		const glyphCount = data.getUint16(offset + 4)
		const classValueArray = Array.from({ length: glyphCount }, (_, index) =>
			data.getUint16(offset + 6 + index * 2),
		)
		return { classFormat: 1, classValueArray, glyphCount, startGlyphID }
	}

	if (format === 2) {
		const rangeCount = data.getUint16(offset + 2)
		const classRangeRecords = Array.from({ length: rangeCount }, (_, index) => {
			const record = offset + 4 + index * 6
			return {
				class: data.getUint16(record + 4),
				endGlyphID: data.getUint16(record + 2),
				startGlyphID: data.getUint16(record),
			}
		})
		return { classFormat: 2, classRangeRecords }
	}

	return { classFormat: 0 }
}

export function classOfGlyph(classDefinition: ClassDefinition, glyphId: number) {
	if (classDefinition.classFormat === 1) {
		const index = glyphId - classDefinition.startGlyphID
		return classDefinition.classValueArray[index] ?? 0
	}

	if (classDefinition.classFormat === 2) {
		const records = classDefinition.classRangeRecords
		let low = 0
		let high = records.length - 1

		while (low <= high) {
			const middle = Math.floor((low + high) / 2)
			const record = records[middle]

			if (glyphId < record.startGlyphID) high = middle - 1
			else if (glyphId > record.endGlyphID) low = middle + 1
			else return record.class
		}
	}

	return 0
}

export function glyphsFromCmap(cmap: CmapTable | null | undefined): number[] {
	if (!cmap || typeof cmap !== 'object') return []

	const cached = cmapGlyphCache.get(cmap)
	if (cached) return cached

	const glyphs = new Set<number>()
	for (const { platformID, encodingID } of cmap.getSupportedEncodings?.() ?? []) {
		const ranges = cmap.getSupportedCharCodes?.(platformID, encodingID)
		if (!Array.isArray(ranges)) continue

		for (const range of ranges) {
			const start = range.start ?? range.startCharCode ?? range.startCode
			const end = range.end ?? range.endCharCode ?? range.endCode
			if (start === undefined || end === undefined) continue

			for (let codePoint = start; codePoint <= end && glyphs.size < 4096; codePoint++) {
				const glyphId = cmap.getGlyphId?.(codePoint)
				if (glyphId) glyphs.add(glyphId)
			}

			if (glyphs.size >= 4096) break
		}

		if (glyphs.size >= 4096) break
	}

	const result = [...glyphs]
	cmapGlyphCache.set(cmap, result)
	return result
}

export function addContextExamples(
	backtrack: string[][],
	input: string[][],
	lookahead: string[][],
	examples: Set<string>,
) {
	const prefix = backtrack.map((values) => values[0] ?? '').join('')
	const middle = input.map((values) => values[0] ?? '').join('')
	const suffix = lookahead.map((values) => values[0] ?? '').join('')
	const example = `${prefix}${middle}${suffix}`
	if (example && ![...backtrack, ...input, ...lookahead].some((values) => values.length === 0)) {
		examples.add(example)
	}
}

export function addGlyphContext(
	glyphIds: number[],
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	const characters = mappedCharacters(glyphIds, cmap, cache)
	if (characters.length !== glyphIds.length) return

	addContextExamples(
		[],
		characters.map((character) => [character]),
		[],
		examples,
	)
}

export function readCoverage(data: DataView, offset: number): number[] {
	const format = data.getUint16(offset)
	const count = data.getUint16(offset + 2)
	const glyphs: number[] = []

	if (format === 1) {
		for (let index = 0; index < count && glyphs.length < 80; index++) {
			glyphs.push(data.getUint16(offset + 4 + index * 2))
		}
	} else if (format === 2) {
		for (let index = 0; index < count && glyphs.length < 80; index++) {
			const record = offset + 4 + index * 6
			const start = data.getUint16(record)
			const end = data.getUint16(record + 2)
			for (let glyphId = start; glyphId <= end && glyphs.length < 80; glyphId++) {
				glyphs.push(glyphId)
			}
		}
	}

	return glyphs
}
