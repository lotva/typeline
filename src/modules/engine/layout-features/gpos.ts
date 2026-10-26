import type { CmapTable, LayoutLookup } from 'lib-font'

import {
	addGlyphContext,
	classOfGlyph,
	glyphsFromCmap,
	mappedCharacters,
	readClassDefinition,
	readCoverage,
	unicodeForGlyph,
} from './readers'

export function collectGposExamples(
	lookup: LayoutLookup,
	index: number,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	const data = lookup.parser?.data
	const { lookupType, start: lookupStart, subtableOffsets } = lookup
	const subtableOffset = subtableOffsets?.[index]
	if (
		!data ||
		lookupType === undefined ||
		lookupStart === undefined ||
		subtableOffset === undefined
	) {
		return
	}

	let type = lookupType
	let start = lookupStart + subtableOffset
	let format = data.getUint16(start)
	if (type === 9 && format === 1) {
		type = data.getUint16(start + 2)
		start += data.getUint32(start + 4)
		format = data.getUint16(start)
	}

	if (type === 2) {
		collectPairExamples(start, format, data, cmap, cache, examples)
		return
	}

	if (type === 4) {
		collectMarkToBaseExamples(start, format, data, cmap, cache, examples)
		return
	}

	if (type === 5 || type === 6) return

	const coverageOffset = data.getUint16(start + 2)
	const glyphIds = readCoverage(data, start + coverageOffset)
	for (const character of mappedCharacters(glyphIds, cmap, cache)) {
		examples.add(character)
		if (examples.size >= 32) return
	}
}

function collectPairExamples(
	start: number,
	format: number,
	data: DataView,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	const coverage = readCoverage(data, start + data.getUint16(start + 2))
	const valueFormat1 = data.getUint16(start + 4)
	const valueFormat2 = data.getUint16(start + 6)
	const valueRecordSize1 = 2 * countBits(valueFormat1)
	const valueRecordSize2 = 2 * countBits(valueFormat2)
	const valueRecordSize = valueRecordSize1 + valueRecordSize2

	if (format === 1) {
		const pairSetCount = data.getUint16(start + 8)

		for (let setIndex = 0; setIndex < pairSetCount && setIndex < coverage.length; setIndex++) {
			const pairSetOffset = data.getUint16(start + 10 + setIndex * 2)
			if (pairSetOffset === 0) continue

			const pairSet = start + pairSetOffset
			const pairValueCount = data.getUint16(pairSet)

			for (let pairIndex = 0; pairIndex < pairValueCount; pairIndex++) {
				const record = pairSet + 2 + pairIndex * (2 + valueRecordSize)
				const secondGlyph = data.getUint16(record)
				const value1 = record + 2
				const value2 = value1 + valueRecordSize1
				if (
					valueRecordHasAdjustment(data, value1, valueFormat1) ||
					valueRecordHasAdjustment(data, value2, valueFormat2)
				) {
					addGlyphContext([coverage[setIndex], secondGlyph], cmap, cache, examples)
				}
				if (examples.size >= 32) return
			}
		}

		return
	}

	if (format !== 2) return

	const class1 = readClassDefinition(data, start + data.getUint16(start + 8))
	const class2 = readClassDefinition(data, start + data.getUint16(start + 10))
	const class1Count = data.getUint16(start + 12)
	const class2Count = data.getUint16(start + 14)
	const classRecords = start + 16
	const glyphsByClass = new Map<number, number>()

	for (const glyphId of glyphsFromCmap(cmap)) {
		const classId = classOfGlyph(class2, glyphId)
		if (!glyphsByClass.has(classId)) glyphsByClass.set(classId, glyphId)
	}

	for (const firstGlyph of coverage) {
		const classId = classOfGlyph(class1, firstGlyph)
		if (classId >= class1Count) continue

		for (let secondClass = 0; secondClass < class2Count; secondClass++) {
			const secondGlyph = glyphsByClass.get(secondClass)
			if (secondGlyph === undefined) continue
			const pairIndex = classId * class2Count + secondClass
			const value1 = classRecords + pairIndex * valueRecordSize
			const value2 = value1 + valueRecordSize1
			if (
				!valueRecordHasAdjustment(data, value1, valueFormat1) &&
				!valueRecordHasAdjustment(data, value2, valueFormat2)
			) {
				continue
			}

			addGlyphContext([firstGlyph, secondGlyph], cmap, cache, examples)
			if (examples.size >= 32) return
		}
	}
}

function countBits(value: number) {
	let count = 0
	for (let bit = 0; bit < 16; bit++) {
		if (value & (1 << bit)) count++
	}
	return count
}

function valueRecordHasAdjustment(data: DataView, offset: number, format: number) {
	let hasAdjustment = false
	for (let bit = 0; bit < 8; bit++) {
		const flag = 1 << bit
		if (!(format & flag)) continue

		const value = bit < 4 ? data.getInt16(offset) : data.getUint16(offset)
		if (value !== 0) hasAdjustment = true
		offset += 2
	}
	return hasAdjustment
}

function collectMarkToBaseExamples(
	start: number,
	format: number,
	data: DataView,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	if (format !== 1) return

	const marks = readCoverage(data, start + data.getUint16(start + 2))
	const bases = readCoverage(data, start + data.getUint16(start + 4))
	const classCount = data.getUint16(start + 6)
	const markArray = start + data.getUint16(start + 8)
	const baseArray = start + data.getUint16(start + 10)
	const markCount = Math.min(data.getUint16(markArray), marks.length)
	const baseCount = Math.min(data.getUint16(baseArray), bases.length)

	for (let markIndex = 0; markIndex < markCount; markIndex++) {
		const markRecord = markArray + 2 + markIndex * 4
		const markClass = data.getUint16(markRecord)
		const markAnchorOffset = data.getUint16(markRecord + 2)
		if (markClass >= classCount || markAnchorOffset === 0) continue

		const markCharacter = unicodeForGlyph(cmap, marks[markIndex], cache)
		if (!markCharacter || !/\p{M}/u.test(markCharacter)) continue

		for (let baseIndex = 0; baseIndex < baseCount; baseIndex++) {
			const baseRecord = baseArray + 2 + baseIndex * classCount * 2
			const baseAnchorOffset = data.getUint16(baseRecord + markClass * 2)
			if (baseAnchorOffset === 0) continue

			const baseCharacter = unicodeForGlyph(cmap, bases[baseIndex], cache)
			if (!baseCharacter || /\p{M}/u.test(baseCharacter)) continue

			examples.add(`${baseCharacter}${markCharacter}`)
			if (examples.size >= 32) return
		}
	}
}
