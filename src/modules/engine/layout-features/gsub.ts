import type { CmapTable, GsubSubtable } from 'lib-font'

import {
	addContextExamples,
	addGlyphContext,
	classOfGlyph,
	glyphsFromCmap,
	glyphsFromCoverage,
	glyphsInClass,
	mappedCharacters,
	readClassDefinition,
	readCoverage,
} from './readers'

// Map covered glyphs back through cmap and retain context for substitutions.
export function collectGsubExamples(
	subtable: GsubSubtable,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	const coverage = subtable.getCoverageTable?.()
	const glyphIds = glyphsFromCoverage(coverage)

	if (subtable.type === 4 && coverage?.glyphArray) {
		const getLigatureSet = subtable.getLigatureSet
		if (!getLigatureSet) return

		for (let setIndex = 0; setIndex < (subtable.ligatureSetOffsets?.length ?? 0); setIndex++) {
			const ligatures = getLigatureSet.call(subtable, setIndex)
			for (let ligatureIndex = 0; ligatureIndex < ligatures.ligatureCount; ligatureIndex++) {
				const ligature = ligatures.getLigature(ligatureIndex)
				const sequence = mappedCharacters(
					[coverage.glyphArray[setIndex], ...ligature.componentGlyphIDs],
					cmap,
					cache,
				)
				if (sequence.length === ligature.componentCount) examples.add(sequence.join(''))
				if (examples.size >= 32) return
			}
		}
		return
	}

	if (subtable.type === 5) {
		collectContextualExamples(subtable, cmap, cache, examples)
		return
	}

	if (subtable.type === 6) {
		collectChainedExamples(subtable, cmap, cache, examples)
		return
	}

	for (const character of mappedCharacters(glyphIds, cmap, cache)) {
		examples.add(character)
		if (examples.size >= 32) return
	}
}

function collectContextualExamples(
	subtable: GsubSubtable,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	if (subtable.format === 1) {
		const getCoverageTable = subtable.getCoverageTable
		const getSubRuleSet = subtable.getSubRuleSet
		if (!getCoverageTable || !getSubRuleSet) return
		const firstGlyphs = glyphsFromCoverage(getCoverageTable.call(subtable))

		for (let setIndex = 0; setIndex < (subtable.subRuleSetCount ?? 0); setIndex++) {
			const firstGlyph = firstGlyphs[setIndex]
			if (firstGlyph === undefined || subtable.subRuleSetOffsets?.[setIndex] === 0) continue

			const rules = getSubRuleSet.call(subtable, setIndex)
			for (let ruleIndex = 0; ruleIndex < rules.subRuleCount; ruleIndex++) {
				const rule = rules.getSubRule(ruleIndex)
				addGlyphContext([firstGlyph, ...rule.inputSequence], cmap, cache, examples)
				if (examples.size >= 32) return
			}
		}

		return
	}

	const data: DataView | undefined = subtable.parser?.data
	if (!data) return

	if (subtable.format === 2) {
		const getCoverageTable = subtable.getCoverageTable
		const getSubClassSet = subtable.getSubClassSet
		const { classDefOffset, start } = subtable
		if (
			!getCoverageTable ||
			!getSubClassSet ||
			start === undefined ||
			classDefOffset === undefined
		) {
			return
		}
		const coverage = glyphsFromCoverage(getCoverageTable.call(subtable))
		const classDefinition = readClassDefinition(data, start + classDefOffset)
		const cmapGlyphs = glyphsFromCmap(cmap)

		for (let setIndex = 0; setIndex < (subtable.subClassSetCount ?? 0); setIndex++) {
			if (subtable.subClassSetOffsets?.[setIndex] === 0) continue

			const firstGlyph = coverage.find(
				(glyphId) => classOfGlyph(classDefinition, glyphId) === setIndex,
			)
			if (firstGlyph === undefined) continue

			const rules = getSubClassSet.call(subtable, setIndex)
			for (let ruleIndex = 0; ruleIndex < rules.subClassRuleCount; ruleIndex++) {
				const rule = rules.getSubClass(ruleIndex)
				const input = [
					mappedCharacters([firstGlyph], cmap, cache),
					...rule.inputSequence.map((classId: number) =>
						mappedCharacters(glyphsInClass(classDefinition, classId, cmapGlyphs), cmap, cache),
					),
				]
				addContextExamples([], input, [], examples)
				if (examples.size >= 32) return
			}
		}

		return
	}

	if (subtable.format === 3) {
		const { coverageOffsets, start } = subtable
		if (start === undefined) return
		const input = (coverageOffsets ?? []).map((offset) =>
			mappedCharacters(readCoverage(data, start + offset), cmap, cache),
		)
		addContextExamples([], input, [], examples)
	}
}

function collectChainedExamples(
	subtable: GsubSubtable,
	cmap: CmapTable | null | undefined,
	cache: Map<number, string | null>,
	examples: Set<string>,
) {
	if (subtable.format === 3) {
		const getCoverageFromOffset = subtable.getCoverageFromOffset
		if (!getCoverageFromOffset) return
		const input = (subtable.inputCoverageOffsets ?? []).map((offset: number) =>
			mappedCharacters(
				glyphsFromCoverage(getCoverageFromOffset.call(subtable, offset)),
				cmap,
				cache,
			),
		)
		const backtrack = (subtable.backtrackCoverageOffsets ?? []).map((offset: number) =>
			mappedCharacters(
				glyphsFromCoverage(getCoverageFromOffset.call(subtable, offset)),
				cmap,
				cache,
			),
		)
		const lookahead = (subtable.lookaheadCoverageOffsets ?? []).map((offset: number) =>
			mappedCharacters(
				glyphsFromCoverage(getCoverageFromOffset.call(subtable, offset)),
				cmap,
				cache,
			),
		)

		addContextExamples(backtrack, input, lookahead, examples)
		return
	}

	if (subtable.format === 1) {
		const getCoverageTable = subtable.getCoverageTable
		const getChainSubRuleSet = subtable.getChainSubRuleSet
		if (!getCoverageTable || !getChainSubRuleSet) return
		const firstGlyphs = glyphsFromCoverage(getCoverageTable.call(subtable))
		for (let setIndex = 0; setIndex < (subtable.chainSubRuleSetCount ?? 0); setIndex++) {
			if (
				firstGlyphs[setIndex] === undefined ||
				subtable.chainSubRuleSetOffsets?.[setIndex] === 0
			) {
				continue
			}
			const rules = getChainSubRuleSet.call(subtable, setIndex)
			for (let ruleIndex = 0; ruleIndex < rules.chainSubRuleCount; ruleIndex++) {
				const rule = rules.getSubRule(ruleIndex)
				const input = mappedCharacters([firstGlyphs[setIndex], ...rule.inputSequence], cmap, cache)
				const backtrack = mappedCharacters(rule.backtrackSequence, cmap, cache)
				const lookahead = mappedCharacters(rule.lookaheadSequence, cmap, cache)
				if (input.length === rule.inputGlyphCount) {
					addContextExamples([backtrack], [input], [lookahead], examples)
				}
				if (examples.size >= 32) return
			}
		}
		return
	}

	if (subtable.format === 2) {
		const getCoverageTable = subtable.getCoverageTable
		const getInputClassDef = subtable.getInputClassDef
		const getBacktrackClassDef = subtable.getBacktrackClassDef
		const getLookaheadClassDef = subtable.getLookaheadClassDef
		const getChainSubClassSet = subtable.getChainSubClassSet
		if (
			!getCoverageTable ||
			!getInputClassDef ||
			!getBacktrackClassDef ||
			!getLookaheadClassDef ||
			!getChainSubClassSet
		) {
			return
		}
		const firstGlyphs = glyphsFromCoverage(getCoverageTable.call(subtable))
		const inputClasses = getInputClassDef.call(subtable)
		const backtrackClasses = getBacktrackClassDef.call(subtable)
		const lookaheadClasses = getLookaheadClassDef.call(subtable)
		const cmapGlyphs = glyphsFromCmap(cmap)

		for (let setIndex = 0; setIndex < (subtable.chainSubClassSetCount ?? 0); setIndex++) {
			if (
				firstGlyphs[setIndex] === undefined ||
				subtable.chainSubClassSetOffsets?.[setIndex] === 0
			) {
				continue
			}
			const rules = getChainSubClassSet.call(subtable, setIndex)

			for (let ruleIndex = 0; ruleIndex < rules.chainSubClassRuleCount; ruleIndex++) {
				const rule = rules.getSubClass(ruleIndex)
				const firstInput = mappedCharacters([firstGlyphs[setIndex]], cmap, cache)
				const input = [
					firstInput,
					...rule.inputSequence.map((classId: number) =>
						mappedCharacters(glyphsInClass(inputClasses, classId, cmapGlyphs), cmap, cache),
					),
				]
				const backtrack = rule.backtrackSequence.map((classId: number) =>
					mappedCharacters(glyphsInClass(backtrackClasses, classId, cmapGlyphs), cmap, cache),
				)
				const lookahead = rule.lookaheadSequence.map((classId: number) =>
					mappedCharacters(glyphsInClass(lookaheadClasses, classId, cmapGlyphs), cmap, cache),
				)

				addContextExamples(backtrack, input, lookahead, examples)
				if (examples.size >= 32) return
			}
		}
	}
}
