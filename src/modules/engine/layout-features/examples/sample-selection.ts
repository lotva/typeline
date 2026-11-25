import type { GlyphCharacterMap } from './cmap-characters'
import type { PreviewContext } from './preview'

import { MAX_FEATURE_EXAMPLES } from '../config/limits'
import { FEATURE_POLICIES, SCRIPT_LETTER_PATTERNS } from '../config/sample-policies'

const MARK_SEQUENCE = /^\p{M}{2,}$/u

function addBaseToMarkSequences(examples: string[], context: PreviewContext, script: string) {
	if (!examples.some((example) => MARK_SEQUENCE.test(example))) return examples

	const base = baseCharacterForScript(script, context.glyphCharacters)
	if (!base) return examples

	return examples.map((example) => (MARK_SEQUENCE.test(example) ? `${base}${example}` : example))
}

function baseCharacterForScript(script: string, cache: GlyphCharacterMap) {
	const scriptPattern = SCRIPT_LETTER_PATTERNS[script]
	let firstLetter: string | null = null

	for (const characters of cache.values()) {
		for (const character of characters) {
			if (!/\p{L}/u.test(character)) continue
			if (scriptPattern?.test(character)) return character
			firstLetter ??= character
		}
	}

	return firstLetter
}

function sampleIsSupported(sample: string, context: PreviewContext) {
	if (!context.cmap?.getGlyphId) return false

	try {
		for (const character of sample) {
			if (!context.cmap.getGlyphId(character.codePointAt(0) ?? 0)) return false
		}
		return true
	} catch {
		return false
	}
}

function sampleMatchesScript(sample: string, scriptPattern: RegExp) {
	let hasScriptLetter = false

	for (const character of sample) {
		if (!/\p{L}/u.test(character)) continue
		if (!scriptPattern.test(character)) return false
		hasScriptLetter = true
	}

	return hasScriptLetter
}

export function preferScriptMatchedExamples(examples: string[], script: string) {
	const scriptPattern = SCRIPT_LETTER_PATTERNS[script]
	if (!scriptPattern) return examples

	const matchingExamples = examples.filter((example) => sampleMatchesScript(example, scriptPattern))
	return matchingExamples.length > 0 ? matchingExamples : examples
}

export function curatedSamples(tag: string, context: PreviewContext) {
	return (FEATURE_POLICIES[tag]?.curated ?? [])
		.filter((sample) => sampleIsSupported(sample, context))
		.slice(0, MAX_FEATURE_EXAMPLES)
}

export function fallbackSamples(tag: string, context: PreviewContext) {
	return (FEATURE_POLICIES[tag]?.fallback ?? [])
		.filter((sample) => sampleIsSupported(sample, context))
		.slice(0, MAX_FEATURE_EXAMPLES)
}

export function postProcessLookupSamples(
	tag: string,
	examples: string[],
	context: PreviewContext,
	script: string,
) {
	if (!FEATURE_POLICIES[tag]?.postProcessMarkSequences) return examples
	return addBaseToMarkSequences(examples, context, script)
}

export function mergeSamples(
	tag: string,
	curatedExamples: string[],
	lookupExamples: string[],
): string[] {
	const policy = FEATURE_POLICIES[tag]
	const ordered = policy?.curatedFirst
		? [...curatedExamples, ...lookupExamples]
		: [...lookupExamples, ...curatedExamples]
	return [...new Set(ordered)].slice(0, MAX_FEATURE_EXAMPLES)
}
