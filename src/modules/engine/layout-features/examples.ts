import type { CmapTable, LayoutFeatureLookupTable } from 'lib-font'

import type { FeatureExampleSet, FeatureUsage } from './types'

import { collectGposExamples } from './gpos'
import { collectGsubExamples } from './gsub'
import { bcp47Language } from './usages'

const VERTICAL_SCRIPTS = new Set(['bopo', 'hang', 'hani', 'hira', 'kana'])

function lookupExamples(
	table: LayoutFeatureLookupTable,
	lookupIndex: number,
	tableName: 'GSUB' | 'GPOS',
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
) {
	try {
		const lookup = table.getLookup(lookupIndex, tableName)
		const examples = new Set<string>()

		for (let index = 0; index < lookup.subTableCount && examples.size < 32; index++) {
			if (tableName === 'GSUB') {
				const subtable = lookup.getSubTable?.(index)
				if (subtable) collectGsubExamples(subtable, cmap, cache, examples)
			} else {
				collectGposExamples(lookup, index, cmap, cache, examples)
			}
		}

		return [...examples]
	} catch {
		return []
	}
}

export function examplesForFeature(
	tag: string,
	usages: Map<string, FeatureUsage[]>,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
): FeatureExampleSet | null {
	const sortedUsages = (usages.get(tag) ?? []).toSorted((left, right) => {
		if (tag === 'vkrn') {
			const leftIsVertical = VERTICAL_SCRIPTS.has(left.script)
			const rightIsVertical = VERTICAL_SCRIPTS.has(right.script)
			if (leftIsVertical !== rightIsVertical) {
				return Number(rightIsVertical) - Number(leftIsVertical)
			}
		}

		if (tag === 'locl') {
			const leftHasLanguage = bcp47Language(left.language) !== null
			const rightHasLanguage = bcp47Language(right.language) !== null
			if (leftHasLanguage !== rightHasLanguage) {
				return Number(rightHasLanguage) - Number(leftHasLanguage)
			}
		}

		return left.priority - right.priority
	})

	for (const usage of sortedUsages) {
		const examples = new Set<string>()
		const parsedLookups = new Set<string>()

		for (const lookupIndex of usage.lookups) {
			const lookupKey = `${usage.tableName}:${lookupIndex}`
			if (parsedLookups.has(lookupKey)) continue
			parsedLookups.add(lookupKey)

			for (const example of lookupExamples(
				usage.table,
				lookupIndex,
				usage.tableName,
				cmap,
				cache,
			)) {
				examples.add(example)
				if (examples.size >= 32) break
			}
		}

		if (examples.size > 0) {
			return {
				examples: [...examples],
				lang: bcp47Language(usage.language),
				language: usage.language,
				script: usage.script,
			}
		}
	}

	return null
}
