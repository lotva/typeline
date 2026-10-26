import type { CmapTable, LayoutLookup } from 'lib-font'

import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontMeta } from '../src/modules/engine'
import type { FeatureUsage } from '../src/modules/engine/layout-features/types'

import { extractLayoutFeatures } from '../src/modules/engine/layout-features'
import { featureDefinition } from '../src/modules/engine/layout-features/catalog'
import { examplesForFeature } from '../src/modules/engine/layout-features/examples'
import { LayoutFeaturesModel } from '../src/modules/root/modules/layout-features'

function featureExamples(
	tableName: FeatureUsage['tableName'],
	lookup: LayoutLookup,
	cmap: CmapTable,
) {
	const usage: FeatureUsage = {
		language: 'dflt',
		lookups: [0],
		priority: 0,
		required: false,
		script: 'latn',
		table: { getLookup: () => lookup },
		tableName,
	}

	return examplesForFeature('test', new Map([['test', [usage]]]), cmap, new Map())?.examples ?? []
}

function cmapForGlyphs(glyphs: Record<number, string>) {
	return { reverse: (glyphId: number) => ({ unicode: glyphs[glyphId] }) }
}

function featureUsage(
	glyphId: number,
	language: string,
	script: string,
	priority: number,
): FeatureUsage {
	return {
		language,
		lookups: [0],
		priority,
		required: false,
		script,
		table: {
			getLookup: () => ({
				getSubTable: () => ({ getCoverageTable: () => ({ glyphArray: [glyphId] }), type: 1 }),
				subTableCount: 1,
			}),
		},
		tableName: 'GSUB',
	}
}

test('keeps a language system required feature enabled', () => {
	const featureRecords = [{ featureTag: 'reqd' }, { featureTag: 'salt' }]
	const featureTables = [
		{ featureTag: 'reqd', lookupListIndices: [] },
		{ featureTag: 'salt', lookupListIndices: [] },
	]
	const gsub = {
		featureList: { featureRecords },
		getFeature(indexOrTag: number | string) {
			const index =
				typeof indexOrTag === 'number'
					? indexOrTag
					: featureRecords.findIndex((record) => record.featureTag === indexOrTag)
			return featureTables[index]
		},
		getLangSysTable: () => ({ featureIndices: [1], requiredFeatureIndex: 0 }),
		getLookup: () => ({ subTableCount: 0 }),
		getScriptTable: () => ({}),
		getSupportedLangSys: () => ['dflt'],
		getSupportedScripts: () => ['latn'],
	}

	const features = extractLayoutFeatures(gsub, null, null, null)

	deepStrictEqual(
		features.map(({ tag, defaultState }) => ({ defaultState, tag })),
		[
			{ defaultState: 'fixed', tag: 'reqd' },
			{ defaultState: 'off', tag: 'salt' },
		],
	)
})

test('shows vkrn as a vertical-text feature', () => {
	const gpos = {
		featureList: { featureRecords: [{ featureTag: 'vkrn' }] },
		getFeature: () => ({ featureTag: 'vkrn', lookupListIndices: [] }),
		getLangSysTable: () => ({ featureIndices: [0], requiredFeatureIndex: 0xffff }),
		getLookup: () => ({ subTableCount: 0 }),
		getScriptTable: () => ({}),
		getSupportedLangSys: () => ['dflt'],
		getSupportedScripts: () => ['DFLT'],
	}

	const [vkrn] = extractLayoutFeatures(null, gpos, null, null)
	deepStrictEqual(vkrn.context, { label: 'Vertical text', writingMode: 'vertical-rl' })
})

test('prefers a vertical-script example for vkrn', () => {
	const example = examplesForFeature(
		'vkrn',
		new Map([['vkrn', [featureUsage(1, 'dflt', 'latn', 0), featureUsage(2, 'dflt', 'kana', 1)]]]),
		cmapForGlyphs({ 1: 'A', 2: '日' }),
		new Map(),
	)

	deepStrictEqual(example?.script, 'kana')
	deepStrictEqual(example?.examples, ['日'])
})

test('uses examples from one language usage and maps only known BCP 47 tags', () => {
	const cmap = cmapForGlyphs({ 1: 'a', 2: 'Я' })
	const localized = examplesForFeature(
		'locl',
		new Map([['locl', [featureUsage(1, 'dflt', 'latn', 0), featureUsage(2, 'RUS ', 'cyrl', 2)]]]),
		cmap,
		new Map(),
	)

	deepStrictEqual(localized, {
		examples: ['Я'],
		lang: 'ru',
		language: 'RUS ',
		script: 'cyrl',
	})

	const unknownLanguage = examplesForFeature(
		'test',
		new Map([['test', [featureUsage(1, 'ZZZZ', 'latn', 0)]]]),
		cmap,
		new Map(),
	)
	deepStrictEqual(unknownLanguage?.lang, null)
})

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

test('shows the full input sequence for a format 2 contextual substitution', () => {
	const data = new DataView(new ArrayBuffer(24))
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

test('shows both glyphs for a pair positioning lookup', () => {
	const data = new DataView(new ArrayBuffer(30))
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
	const cmap = {
		getGlyphId: (codePoint: number) => (codePoint === 65 ? 1 : codePoint === 66 ? 2 : 0),
		getSupportedCharCodes: () => [{ end: 66, start: 65 }],
		getSupportedEncodings: () => [{ encodingID: 1, platformID: 3 }],
		reverse: (glyphId: number) => ({
			unicode: glyphId === 1 ? 'A' : glyphId === 2 ? 'V' : undefined,
		}),
	}

	deepStrictEqual(featureExamples('GPOS', lookup, cmap), ['AV'])
})

test('shows a base character with its combining mark for mark-to-base positioning', () => {
	const data = new DataView(new ArrayBuffer(68))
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

const meta: FontMeta = {
	codePoints: [0x41],
	familyName: 'Fixture',
	fileSize: 4,
	format: 'TTF',
	fullName: 'Fixture Regular',
	isVariable: false,
	layoutFeatures: [
		{
			context: null,
			defaultState: 'on',
			examples: ['fi'],
			lang: null,
			language: null,
			name: 'Standard Ligatures',
			script: 'latn',
			tag: 'liga',
		},
		{
			context: null,
			defaultState: 'off',
			examples: ['a'],
			lang: null,
			language: null,
			name: 'Stylistic Alternates',
			script: 'latn',
			tag: 'salt',
		},
		{
			context: null,
			defaultState: 'fixed',
			examples: ['A'],
			lang: null,
			language: null,
			name: 'Localized Forms',
			script: 'latn',
			tag: 'locl',
		},
		{
			context: null,
			defaultState: 'fixed',
			examples: ['AV'],
			lang: null,
			language: null,
			name: 'Kerning',
			script: 'latn',
			tag: 'kern',
		},
	],
	namedInstances: [],
	style: 'normal',
	subfamilyName: 'Regular',
	variableAxes: [],
	weight: 400,
	width: 100,
}

test('keeps required features and kerning enabled when optional features are cleared', () => {
	const metaSignal = signal<FontMeta | null>(meta)
	using selection = new LayoutFeaturesModel(metaSignal)
	selection.reset(meta.layoutFeatures)

	deepStrictEqual(featureDefinition('kern', null, null), ['Kerning', 'fixed'])
	deepStrictEqual([...selection.selected.value], ['liga', 'salt', 'locl', 'kern'])
	deepStrictEqual(selection.dropFeatures.value, [])

	selection.toggle('salt')
	deepStrictEqual(selection.dropFeatures.value, ['salt'])

	selection.clear()
	deepStrictEqual([...selection.selected.value], ['locl', 'kern'])
	deepStrictEqual(selection.dropFeatures.value, ['liga', 'salt'])

	selection.toggle('locl')
	selection.toggle('kern')
	deepStrictEqual([...selection.selected.value], ['locl', 'kern'])
})
