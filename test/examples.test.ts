import { deepStrictEqual } from 'node:assert/strict'
import { test } from 'node:test'

import {
	cmapForGlyphs,
	examplesForUsages,
	featureUsage,
	lookupForGlyphs,
	usageWithLookups,
} from './helpers/layout-features'

test('prefers a vertical-script example for vkrn', () => {
	const cmap = cmapForGlyphs({ 1: 'A', 2: '日' })
	const example = examplesForUsages(
		'vkrn',
		[featureUsage(1, 'dflt', 'latn', 0), featureUsage(2, 'dflt', 'kana', 1)],
		cmap,
	)

	deepStrictEqual(example?.script, 'kana')
	deepStrictEqual(example?.examples, ['日'])
})

test('uses examples from one language usage and maps only known BCP 47 tags', () => {
	const cmap = cmapForGlyphs({ 1: 'a', 2: 'Я' })
	const localized = examplesForUsages(
		'locl',
		[featureUsage(1, 'dflt', 'latn', 0), featureUsage(2, 'RUS ', 'cyrl', 2)],
		cmap,
	)

	deepStrictEqual(localized, {
		examples: ['Я'],
		lang: 'ru',
		language: 'RUS ',
		script: 'cyrl',
	})

	const unknownLanguage = examplesForUsages('test', [featureUsage(1, 'ZZZZ', 'latn', 0)], cmap)
	deepStrictEqual(unknownLanguage?.lang, null)
})

test('checks later feature usages before using a suggested code sample', () => {
	const fallbackCharacters = [...new Set('<= >= == != -> =>'.replaceAll(' ', ''))]
	const glyphs = Object.fromEntries(
		fallbackCharacters.map((character, index) => [index + 1, character]),
	)
	glyphs[100] = 'a'
	const cmap = cmapForGlyphs(glyphs)
	const emptyUsage = usageWithLookups([], () => ({ subTableCount: 0 }), 'latn', 0)
	const lookupUsage = usageWithLookups([0], () => lookupForGlyphs([100]), 'latn', 1)

	const result = examplesForUsages('ss02', [emptyUsage, lookupUsage], cmap)

	deepStrictEqual(result?.examples, ['a'])
})

test('uses code samples as fallback when every lookup is empty', () => {
	const fallbackCharacters = [...new Set('<= >= == != -> =>'.replaceAll(' ', ''))]
	const glyphs = Object.fromEntries(
		fallbackCharacters.map((character, index) => [index + 1, character]),
	)
	const cmap = cmapForGlyphs(glyphs)
	const usage = usageWithLookups([0], () => ({ subTableCount: 0 }))
	const result = examplesForUsages('ss02', [usage], cmap)

	deepStrictEqual(result?.examples, ['<=', '>=', '==', '!=', '->', '=>'])
})

test('samples across lookups before applying the example limit', () => {
	const cmap = cmapForGlyphs({
		1: 'a',
		2: 'b',
		3: 'c',
		4: 'd',
		5: 'e',
		6: 'f',
		7: 'g',
		8: 'h',
		9: 'i',
	})
	const lookups = [
		lookupForGlyphs([1, 2, 3]),
		lookupForGlyphs([4, 5, 6]),
		lookupForGlyphs([7, 8, 9]),
	]
	const usage = usageWithLookups([0, 1, 2], (index) => lookups[index])
	const result = examplesForUsages('test', [usage], cmap)

	deepStrictEqual(result?.examples, ['a', 'd', 'g', 'b', 'e', 'h', 'c', 'f', 'i'])
})

test('uses a plain numeric curated sample when a fractional sample is unsupported', () => {
	const cmap = cmapForGlyphs({ 1: '1', 2: '2' })
	const usage = usageWithLookups([0], () => ({ subTableCount: 0 }))
	const result = examplesForUsages('frac', [usage], cmap)

	deepStrictEqual(result?.examples, ['12'])
})

test('prefers lookup examples that match the feature usage script', () => {
	const cmap = cmapForGlyphs({ 1: 'a', 2: 'α' })
	const usage = usageWithLookups([0], () => lookupForGlyphs([1, 2]))
	const result = examplesForUsages('ccmp', [usage], cmap)

	deepStrictEqual(result?.examples, ['a'])

	const unmatchedUsage = usageWithLookups([0], () => lookupForGlyphs([2]))
	deepStrictEqual(examplesForUsages('ccmp', [unmatchedUsage], cmap)?.examples, ['α'])
})

test('includes lowercase and uppercase ij in the diphthong fallback', () => {
	const characters = [...new Set('aeoijAEOIJ')]
	const cmap = cmapForGlyphs(
		Object.fromEntries(characters.map((character, index) => [index + 1, character])),
	)
	const usage = usageWithLookups([0], () => ({ subTableCount: 0 }))
	const result = examplesForUsages('dpng', [usage], cmap)

	deepStrictEqual(result?.examples, ['ae', 'oe', 'ij', 'AE', 'OE', 'IJ'])
})

test('combines curated and lookup samples', () => {
	const cmap = cmapForGlyphs({
		1: '1',
		2: '2',
		3: '/',
		4: '3',
		5: '4',
		6: ' ',
		7: 'a',
	})
	const usage = usageWithLookups([0], () => lookupForGlyphs([7]))
	const result = examplesForUsages('frac', [usage], cmap)

	deepStrictEqual(result?.examples, ['1/2 3/4', '1/4', '12', 'a'])
})
