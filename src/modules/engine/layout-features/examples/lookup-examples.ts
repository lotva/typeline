import type { LayoutFeatureLookupTable } from 'lib-font'

import type { FeatureUsage } from '../usages'
import type { GlyphCharacterMap } from './cmap-characters'
import type { PreviewContext } from './preview'

import { MAX_FEATURE_EXAMPLES, MAX_LOOKUP_EXAMPLES } from '../config/limits'
import { collectGposExamples } from './gpos'
import { collectGsubExamples } from './gsub'

function lookupExamples(
	table: LayoutFeatureLookupTable,
	lookupIndex: number,
	tableName: 'GSUB' | 'GPOS',
	cache: GlyphCharacterMap,
	lookupCache: Map<string, string[]>,
) {
	const key = `${tableName}:${lookupIndex}`
	if (lookupCache.has(key)) return lookupCache.get(key) ?? []

	try {
		const lookup = table.getLookup(lookupIndex, tableName)
		const examples = new Set<string>()

		for (
			let index = 0;
			index < lookup.subTableCount && examples.size < MAX_LOOKUP_EXAMPLES;
			index++
		) {
			if (tableName === 'GSUB') {
				const subtable = lookup.getSubTable?.(index)
				if (subtable) collectGsubExamples(subtable, cache, examples)
			} else {
				collectGposExamples(lookup, index, cache, examples)
			}
		}

		const result = [...examples]
		lookupCache.set(key, result)
		return result
	} catch {
		lookupCache.set(key, [])
		return []
	}
}

export function lookupExamplesForUsage(usage: FeatureUsage, context: PreviewContext) {
	const examplesByLookup = [...new Set(usage.lookups)].map((lookupIndex) =>
		lookupExamples(
			usage.table,
			lookupIndex,
			usage.tableName,
			context.glyphCharacters,
			context.lookupCache,
		),
	)
	const examples = new Set<string>()

	for (
		let index = 0;
		index < MAX_LOOKUP_EXAMPLES && examples.size < MAX_FEATURE_EXAMPLES;
		index++
	) {
		let hasMoreExamples = false
		for (const lookupExamples of examplesByLookup) {
			const example = lookupExamples[index]
			if (example === undefined) continue

			hasMoreExamples = true
			examples.add(example)
			if (examples.size >= MAX_FEATURE_EXAMPLES) break
		}
		if (!hasMoreExamples) break
	}

	return [...examples]
}
