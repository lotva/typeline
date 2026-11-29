import type { FontData } from '@/modules/corpus/types'

export function selectionIndex(data: FontData | null) {
	const codePoints = new Set<number>()

	for (const group of data?.glyphGroups ?? []) {
		for (const glyph of group.glyphs) codePoints.add(glyph.codePoint)
	}

	return {
		codePoints,

		languages: new Map(
			data?.scriptGroups.flatMap((group) =>
				group.allLangs.map((language) => [language.id, language.subsetCPs]),
			),
		),

		presets: new Map(
			data?.presets.map((preset) => [
				preset.id,
				new Set([...preset.codePoints].filter((cp) => codePoints.has(cp))),
			]),
		),
	}
}

const FUNCTIONAL_PRESETS = new Set(['Math', 'Symbols', 'Essentials'])

function containsAll(active: ReadonlySet<number>, codePoints: ReadonlySet<number>) {
	for (const cp of codePoints) {
		if (!active.has(cp)) return false
	}

	return true
}

export function resolveActivePresets(
	presets: ReadonlyMap<string, ReadonlySet<number>>,
	selected: ReadonlySet<string>,
	active: ReadonlySet<number>,
) {
	const result = new Set<string>()

	for (const [id, codePoints] of presets) {
		const enabled = FUNCTIONAL_PRESETS.has(id)
			? selected.has(id)
			: codePoints.size > 0 && containsAll(active, codePoints)

		if (enabled) result.add(id)
	}

	return result
}
