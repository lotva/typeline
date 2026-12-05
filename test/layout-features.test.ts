import { signal } from '@preact/signals'
import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontMeta } from '../src/modules/engine'

import { extractLayoutFeatures } from '../src/modules/engine/layout-features'
import { featureDefinition } from '../src/modules/engine/layout-features/config/feature-catalog'
import { LayoutFeaturesModel } from '../src/modules/root/modules/layout-features'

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

test('preserves disabled feature preferences across fonts with different features', () => {
	const metaSignal = signal<FontMeta | null>(meta)
	using selection = new LayoutFeaturesModel(metaSignal)
	selection.toggle('liga')

	metaSignal.value = {
		...meta,
		layoutFeatures: meta.layoutFeatures.filter((feature) => feature.tag !== 'liga'),
	}
	selection.selectAll()
	metaSignal.value = meta

	deepStrictEqual(selection.dropFeatures.value, ['liga'])
	selection.applyDisabledTags(new Set(['liga', 'locl']))
	deepStrictEqual(selection.selected.value.has('locl'), true)
	deepStrictEqual(selection.selected.value.has('liga'), false)
})
