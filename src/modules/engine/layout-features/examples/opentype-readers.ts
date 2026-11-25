import type { ClassDefinition, CoverageTable } from 'lib-font'

import { MAX_COVERAGE_GLYPHS } from '../config/limits'

export function glyphsFromCoverage(
	coverage: CoverageTable | undefined,
	limit = MAX_COVERAGE_GLYPHS,
) {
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
			if (glyphs.length >= MAX_COVERAGE_GLYPHS) break
		}

		return glyphs
	}

	if (classDefinition.classFormat === 1) {
		for (
			let index = 0;
			index < classDefinition.glyphCount && glyphs.length < MAX_COVERAGE_GLYPHS;
			index++
		) {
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
				glyphId <= record.endGlyphID && glyphs.length < MAX_COVERAGE_GLYPHS;
				glyphId++
			) {
				glyphs.push(glyphId)
			}
			if (glyphs.length >= MAX_COVERAGE_GLYPHS) return glyphs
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

export function readCoverage(data: DataView, offset: number): number[] {
	const format = data.getUint16(offset)
	const count = data.getUint16(offset + 2)
	const glyphs: number[] = []

	if (format === 1) {
		for (let index = 0; index < count && glyphs.length < MAX_COVERAGE_GLYPHS; index++) {
			glyphs.push(data.getUint16(offset + 4 + index * 2))
		}
	} else if (format === 2) {
		for (let index = 0; index < count && glyphs.length < MAX_COVERAGE_GLYPHS; index++) {
			const record = offset + 4 + index * 6
			const start = data.getUint16(record)
			const end = data.getUint16(record + 2)
			for (let glyphId = start; glyphId <= end && glyphs.length < MAX_COVERAGE_GLYPHS; glyphId++) {
				glyphs.push(glyphId)
			}
		}
	}

	return glyphs
}
