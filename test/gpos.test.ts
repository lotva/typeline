import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import { cmapForGlyphs, featureExamples } from './helpers/layout-features'

test('shows both glyphs for a pair positioning lookup', () => {
	const data = new DataView(new ArrayBuffer(30))
	// PairPos format 1 starts at byte 4; PairSet offset 14 -> byte 18, Coverage offset 20 -> byte 24.
	data.setUint16(4, 1)
	data.setUint16(6, 20)
	data.setUint16(8, 4)
	data.setUint16(10, 0)
	data.setUint16(12, 1)
	data.setUint16(14, 14)
	data.setUint16(18, 1)
	data.setUint16(20, 2)
	data.setInt16(22, -40)
	data.setUint16(24, 1)
	data.setUint16(26, 1)
	data.setUint16(28, 1)
	const lookup = {
		lookupType: 2,
		parser: { data },
		start: 0,
		subTableCount: 1,
		subtableOffsets: [4],
	}

	deepStrictEqual(featureExamples('GPOS', lookup, cmapForGlyphs({ 1: 'A', 2: 'V' })), ['AV'])
})

test('shows a pair with class-based positioning', () => {
	const data = new DataView(new ArrayBuffer(76))
	// PairPos format 2 starts at byte 4; coverage is at 70, class definitions at 44/60, matrix at 20.
	data.setUint16(4, 2)
	data.setUint16(6, 66)
	data.setUint16(8, 4)
	data.setUint16(10, 0)
	data.setUint16(12, 40)
	data.setUint16(14, 56)
	data.setUint16(16, 2)
	data.setUint16(18, 2)
	data.setInt16(26, -40)
	data.setUint16(44, 2)
	data.setUint16(46, 1)
	data.setUint16(48, 1)
	data.setUint16(50, 1)
	data.setUint16(52, 1)
	data.setUint16(60, 2)
	data.setUint16(62, 1)
	data.setUint16(64, 2)
	data.setUint16(66, 2)
	data.setUint16(68, 1)
	data.setUint16(70, 1)
	data.setUint16(72, 1)
	data.setUint16(74, 1)
	const lookup = {
		lookupType: 2,
		parser: { data },
		start: 0,
		subTableCount: 1,
		subtableOffsets: [4],
	}

	deepStrictEqual(featureExamples('GPOS', lookup, cmapForGlyphs({ 1: 'A', 2: 'V' })), ['AV'])
})

test('shows a base character with its combining mark for mark-to-base positioning', () => {
	const data = new DataView(new ArrayBuffer(68))
	// MarkBasePos format 1 at byte 4; mark/base coverages at 34/40 and arrays at 46/58.
	data.setUint16(4, 1)
	data.setUint16(6, 30)
	data.setUint16(8, 36)
	data.setUint16(10, 1)
	data.setUint16(12, 42)
	data.setUint16(14, 54)
	data.setUint16(34, 1)
	data.setUint16(36, 1)
	data.setUint16(38, 2)
	data.setUint16(40, 1)
	data.setUint16(42, 1)
	data.setUint16(44, 1)
	data.setUint16(46, 1)
	data.setUint16(48, 0)
	data.setUint16(50, 6)
	data.setUint16(52, 1)
	data.setUint16(54, 0)
	data.setUint16(56, 0)
	data.setUint16(58, 1)
	data.setUint16(60, 4)
	data.setUint16(62, 1)
	data.setUint16(64, 0)
	data.setUint16(66, 0)
	const lookup = {
		lookupType: 4,
		parser: { data },
		start: 0,
		subTableCount: 1,
		subtableOffsets: [4],
	}

	deepStrictEqual(featureExamples('GPOS', lookup, cmapForGlyphs({ 1: 'a', 2: '\u0301' })), [
		'a\u0301',
	])
})

test('shows a ligature character with its combining mark', () => {
	const data = new DataView(new ArrayBuffer(48))
	// MarkLigPos format 1 at byte 4; mark coverage at 32, ligature coverage at 40.
	data.setUint16(4, 1)
	data.setUint16(6, 28)
	data.setUint16(8, 36)
	data.setUint16(10, 1)
	data.setUint16(12, 12)
	data.setUint16(14, 20)
	data.setUint16(16, 1)
	data.setUint16(18, 0)
	data.setUint16(20, 4)
	data.setUint16(24, 1)
	data.setUint16(26, 4)
	data.setUint16(28, 1)
	data.setUint16(30, 4)
	data.setUint16(32, 1)
	data.setUint16(34, 1)
	data.setUint16(36, 1)
	data.setUint16(40, 1)
	data.setUint16(42, 1)
	data.setUint16(44, 2)
	const lookup = {
		lookupType: 5,
		parser: { data },
		start: 0,
		subTableCount: 1,
		subtableOffsets: [4],
	}

	deepStrictEqual(featureExamples('GPOS', lookup, cmapForGlyphs({ 1: '\u0301', 2: 'æ' })), [
		'æ\u0301',
	])
})
