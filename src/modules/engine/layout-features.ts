import type { CmapTable, LayoutFeatureTable, LayoutTable, NameTable } from 'lib-font'

import type { FeatureUsage } from './layout-features/types'

import { featureContext, featureDefinition, type LayoutFeature } from './layout-features/catalog'
import { examplesForFeature } from './layout-features/examples'
import { collectFeatureUsages } from './layout-features/usages'

export type { LayoutFeature } from './layout-features/catalog'

export function sortLayoutFeatures(features: LayoutFeature[]) {
	return features.toSorted(
		(left, right) => Number(left.defaultState === 'fixed') - Number(right.defaultState === 'fixed'),
	)
}

export function extractLayoutFeatures(
	gsub: LayoutTable | null | undefined,
	gpos: LayoutTable | null | undefined,
	cmap: CmapTable | null | undefined,
	nameTable: NameTable | null | undefined,
): LayoutFeature[] {
	const tables: { table: LayoutTable; tableName: FeatureUsage['tableName'] }[] = []
	if (gsub) tables.push({ table: gsub, tableName: 'GSUB' })
	if (gpos) tables.push({ table: gpos, tableName: 'GPOS' })

	const usages = new Map<string, FeatureUsage[]>()
	const glyphCharacterCache = new Map<number, string | null>()

	for (const { table, tableName } of tables) {
		for (const [tag, featureUsages] of collectFeatureUsages(table, tableName)) {
			usages.set(tag, [...(usages.get(tag) ?? []), ...featureUsages])
		}
	}

	const records = new Map<string, LayoutFeatureTable>()
	for (const { table } of tables) {
		for (const record of table.featureList?.featureRecords ?? []) {
			if (records.has(record.featureTag)) continue
			records.set(record.featureTag, table.getFeature(record.featureTag))
		}
	}

	return [...records].map(([tag, feature]) => {
		const [name, catalogState] = featureDefinition(tag, feature, nameTable)
		const isRequired = usages.get(tag)?.some((usage) => usage.required) ?? false
		const defaultState = isRequired ? 'fixed' : catalogState
		const exampleSet = examplesForFeature(tag, usages, cmap, glyphCharacterCache)
		return {
			context: featureContext(tag),
			defaultState,
			examples: exampleSet?.examples ?? [],
			lang: exampleSet?.lang ?? null,
			language: exampleSet?.language ?? null,
			name,
			script: exampleSet?.script ?? null,
			tag,
		}
	})
}
