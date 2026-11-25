import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import { cmapForGlyphs, featureExamples } from './helpers/layout-features'

test('shows the full input sequence for a format 1 contextual substitution', () => {
	const subtable = {
		format: 1,
		getCoverageTable: () => ({ glyphArray: [1] }),
		getSubRuleSet: () => ({
			getSubRule: () => ({ glyphCount: 2, inputSequence: [2] }),
			subRuleCount: 1,
		}),
		subRuleSetCount: 1,
		subRuleSetOffsets: [1],
		type: 5,
	}
	const lookup = { getSubTable: () => subtable, subTableCount: 1 }

	deepStrictEqual(featureExamples('GSUB', lookup, cmapForGlyphs({ 1: 'a', 2: 'b' })), ['ab'])
})

test('unwraps an extension substitution lookup', () => {
	const subtable = {
		getSubstTable: () => ({
			getCoverageTable: () => ({ glyphArray: [1] }),
			type: 1,
		}),
		type: 7,
	}
	const lookup = { getSubTable: () => subtable, subTableCount: 1 }

	deepStrictEqual(featureExamples('GSUB', lookup, cmapForGlyphs({ 1: 'a' })), ['a'])
})

test('shows ligature inputs when coverage uses ranges', () => {
	const subtable = {
		getCoverageTable: () => ({
			rangeRecords: [{ endGlyphID: 1, startCoverageIndex: 0, startGlyphID: 1 }],
		}),
		getLigatureSet: () => ({
			getLigature: () => ({ componentCount: 2, componentGlyphIDs: [2] }),
			ligatureCount: 1,
		}),
		ligatureSetOffsets: [1],
		type: 4,
	}
	const lookup = { getSubTable: () => subtable, subTableCount: 1 }

	deepStrictEqual(featureExamples('GSUB', lookup, cmapForGlyphs({ 1: 'f', 2: 'i' })), ['fi'])
})

test('shows the full input sequence for a format 2 contextual substitution', () => {
	const data = new DataView(new ArrayBuffer(24))
	// ClassDef format 1 at byte 10: glyph 1 is class 1; glyph 2 is class 2.
	data.setUint16(10, 1)
	data.setUint16(12, 1)
	data.setUint16(14, 2)
	data.setUint16(16, 1)
	data.setUint16(18, 2)
	const subtable = {
		classDefOffset: 10,
		format: 2,
		getCoverageTable: () => ({ glyphArray: [1] }),
		getSubClassSet: () => ({
			getSubClass: () => ({ inputSequence: [2] }),
			subClassRuleCount: 1,
		}),
		parser: { data },
		start: 0,
		subClassSetCount: 3,
		subClassSetOffsets: [0, 1, 1],
		type: 5,
	}
	const lookup = { getSubTable: () => subtable, subTableCount: 1 }

	deepStrictEqual(featureExamples('GSUB', lookup, cmapForGlyphs({ 1: 'a', 2: 'b' })), ['ab'])
})

test('shows the full input sequence for a format 3 contextual substitution', () => {
	const data = new DataView(new ArrayBuffer(22))
	// The subtable's coverage offsets point to format 1 coverage tables at bytes 10 and 16.
	data.setUint16(10, 1)
	data.setUint16(12, 1)
	data.setUint16(14, 1)
	data.setUint16(16, 1)
	data.setUint16(18, 1)
	data.setUint16(20, 2)
	const subtable = {
		coverageOffsets: [10, 16],
		format: 3,
		parser: { data },
		start: 0,
		type: 5,
	}
	const lookup = { getSubTable: () => subtable, subTableCount: 1 }

	deepStrictEqual(featureExamples('GSUB', lookup, cmapForGlyphs({ 1: 'a', 2: 'b' })), ['ab'])
})
