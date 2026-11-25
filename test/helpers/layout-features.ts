import type { CmapTable, LayoutLookup } from 'lib-font'

import type { FeatureUsage } from '../../src/modules/engine/layout-features/usages'

import {
	examplesForFeature,
	type PreviewContext,
} from '../../src/modules/engine/layout-features/examples'

export type TestCmap = CmapTable & { characters: Map<number, string[]> }

export function cmapForGlyphs(glyphs: Record<number, string>): TestCmap {
	const characters = new Map<number, string[]>()
	const glyphByCodePoint = new Map<number, number>()
	for (const [glyphId, character] of Object.entries(glyphs)) {
		const id = Number(glyphId)
		characters.set(id, [character])
		glyphByCodePoint.set(character.codePointAt(0) ?? 0, id)
	}

	return {
		characters,
		getGlyphId: (codePoint: number) => glyphByCodePoint.get(codePoint) ?? 0,
	}
}

export function featureExamples(
	tableName: FeatureUsage['tableName'],
	lookup: LayoutLookup,
	cmap: TestCmap,
	tag = 'test',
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
	return examplesForUsages(tag, [usage], cmap)?.examples ?? []
}

export function examplesForUsages(tag: string, usages: FeatureUsage[], cmap: TestCmap) {
	const context: PreviewContext = {
		cmap,
		glyphCharacters: cmap.characters,
		lookupCache: new Map(),
	}

	return examplesForFeature(tag, new Map([[tag, usages]]), context)
}

export function featureUsage(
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

export function usageWithLookups(
	lookups: number[],
	getLookup: FeatureUsage['table']['getLookup'],
	script = 'latn',
	priority = 0,
): FeatureUsage {
	return {
		language: 'dflt',
		lookups,
		priority,
		required: false,
		script,
		table: { getLookup },
		tableName: 'GSUB',
	}
}

export function lookupForGlyphs(glyphIds: number[]) {
	return {
		getSubTable: () => ({
			getCoverageTable: () => ({ glyphArray: glyphIds }),
			type: 1,
		}),
		subTableCount: 1,
	}
}
