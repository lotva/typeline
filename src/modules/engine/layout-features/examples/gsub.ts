import type { GsubSubtable } from 'lib-font'

import { MAX_LOOKUP_EXAMPLES } from '../config/limits'
import { glyphIdsFromCharacters, type GlyphCharacterMap, mappedCharacters } from './cmap-characters'
import { addContextExamples, addGlyphContext } from './context'
import {
	classOfGlyph,
	glyphsFromCoverage,
	glyphsInClass,
	readClassDefinition,
	readCoverage,
} from './opentype-readers'

// Map covered glyphs back through cmap and retain context for substitutions.
export function collectGsubExamples(
	subtable: GsubSubtable,
	cache: GlyphCharacterMap,
	examples: Set<string>,
) {
	if (subtable.type === 7) {
		const extension = subtable.getSubstTable?.()
		if (extension && extension.type !== 7) collectGsubExamples(extension, cache, examples)
		return
	}

	const coverage = subtable.getCoverageTable?.()
	const glyphIds = glyphsFromCoverage(coverage)

	if (subtable.type === 4) {
		const getLigatureSet = subtable.getLigatureSet
		if (!getLigatureSet) return
		const firstGlyphs = glyphIds

		for (let setIndex = 0; setIndex < (subtable.ligatureSetOffsets?.length ?? 0); setIndex++) {
			const firstGlyph = firstGlyphs[setIndex]
			if (firstGlyph === undefined) continue

			const ligatures = getLigatureSet.call(subtable, setIndex)
			for (let ligatureIndex = 0; ligatureIndex < ligatures.ligatureCount; ligatureIndex++) {
				const ligature = ligatures.getLigature(ligatureIndex)
				const sequence = mappedCharacters([firstGlyph, ...ligature.componentGlyphIDs], cache)
				if (sequence.length === ligature.componentCount) examples.add(sequence.join(''))
				if (examples.size >= MAX_LOOKUP_EXAMPLES) return
			}
		}
		return
	}

	if (subtable.type === 5) {
		collectContextualExamples(subtable, cache, examples)
		return
	}

	if (subtable.type === 6) {
		collectChainedExamples(subtable, cache, examples)
		return
	}

	for (const character of mappedCharacters(glyphIds, cache)) {
		examples.add(character)
		if (examples.size >= MAX_LOOKUP_EXAMPLES) return
	}
}

function collectContextualExamples(
	subtable: GsubSubtable,
	cache: GlyphCharacterMap,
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
				addGlyphContext([firstGlyph, ...rule.inputSequence], cache, examples)
				if (examples.size >= MAX_LOOKUP_EXAMPLES) return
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
		const cmapGlyphs = glyphIdsFromCharacters(cache)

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
					mappedCharacters([firstGlyph], cache),
					...rule.inputSequence.map((classId: number) =>
						mappedCharacters(glyphsInClass(classDefinition, classId, cmapGlyphs), cache),
					),
				]
				addContextExamples([], input, [], examples)
				if (examples.size >= MAX_LOOKUP_EXAMPLES) return
			}
		}

		return
	}

	if (subtable.format === 3) {
		const { coverageOffsets, start } = subtable
		if (start === undefined) return
		const input = (coverageOffsets ?? []).map((offset) =>
			mappedCharacters(readCoverage(data, start + offset), cache),
		)
		addContextExamples([], input, [], examples)
	}
}

function collectChainedExamples(
	subtable: GsubSubtable,
	cache: GlyphCharacterMap,
	examples: Set<string>,
) {
	if (subtable.format === 3) {
		const getCoverageFromOffset = subtable.getCoverageFromOffset
		if (!getCoverageFromOffset) return
		const input = (subtable.inputCoverageOffsets ?? []).map((offset: number) =>
			mappedCharacters(glyphsFromCoverage(getCoverageFromOffset.call(subtable, offset)), cache),
		)
		const backtrack = (subtable.backtrackCoverageOffsets ?? [])
			.toReversed()
			.map((offset: number) =>
				mappedCharacters(glyphsFromCoverage(getCoverageFromOffset.call(subtable, offset)), cache),
			)
		const lookahead = (subtable.lookaheadCoverageOffsets ?? []).map((offset: number) =>
			mappedCharacters(glyphsFromCoverage(getCoverageFromOffset.call(subtable, offset)), cache),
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
				const input = mappedCharacters([firstGlyphs[setIndex], ...rule.inputSequence], cache)
				const backtrack = mappedCharacters(rule.backtrackSequence.toReversed(), cache)
				const lookahead = mappedCharacters(rule.lookaheadSequence, cache)
				if (input.length === rule.inputGlyphCount) {
					addContextExamples(
						backtrack.length ? [backtrack] : [],
						[input],
						lookahead.length ? [lookahead] : [],
						examples,
					)
				}
				if (examples.size >= MAX_LOOKUP_EXAMPLES) return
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
		const cmapGlyphs = glyphIdsFromCharacters(cache)

		for (let setIndex = 0; setIndex < (subtable.chainSubClassSetCount ?? 0); setIndex++) {
			const firstGlyph = firstGlyphs.find(
				(glyphId) => classOfGlyph(inputClasses, glyphId) === setIndex,
			)
			if (firstGlyph === undefined || subtable.chainSubClassSetOffsets?.[setIndex] === 0) {
				continue
			}
			const rules = getChainSubClassSet.call(subtable, setIndex)

			for (let ruleIndex = 0; ruleIndex < rules.chainSubClassRuleCount; ruleIndex++) {
				const rule = rules.getSubClass(ruleIndex)
				const firstInput = mappedCharacters([firstGlyph], cache)
				const input = [
					firstInput,
					...rule.inputSequence.map((classId: number) =>
						mappedCharacters(glyphsInClass(inputClasses, classId, cmapGlyphs), cache),
					),
				]
				const backtrack = rule.backtrackSequence
					.toReversed()
					.map((classId: number) =>
						mappedCharacters(glyphsInClass(backtrackClasses, classId, cmapGlyphs), cache),
					)
				const lookahead = rule.lookaheadSequence.map((classId: number) =>
					mappedCharacters(glyphsInClass(lookaheadClasses, classId, cmapGlyphs), cache),
				)

				addContextExamples(backtrack, input, lookahead, examples)
				if (examples.size >= MAX_LOOKUP_EXAMPLES) return
			}
		}
	}
}
