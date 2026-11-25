import type { FeatureExampleSet, PreviewContext } from './preview'

import { bcp47Language, type FeatureUsage } from '../usages'
import { lookupExamplesForUsage } from './lookup-examples'
import {
	curatedSamples,
	fallbackSamples,
	mergeSamples,
	preferScriptMatchedExamples,
	postProcessLookupSamples,
} from './sample-selection'

export type { FeatureExampleSet, PreviewContext } from './preview'

const VERTICAL_SCRIPTS = new Set(['bopo', 'hang', 'hani', 'hira', 'kana'])

function orderUsages(tag: string, usages: FeatureUsage[]) {
	return usages.toSorted((left, right) => {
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
}

function resultFor(usage: FeatureUsage, examples: string[]): FeatureExampleSet {
	return {
		examples,
		lang: bcp47Language(usage.language),
		language: usage.language,
		script: usage.script,
	}
}

export function examplesForFeature(
	tag: string,
	usages: Map<string, FeatureUsage[]>,
	context: PreviewContext,
): FeatureExampleSet | null {
	const orderedUsages = orderUsages(tag, usages.get(tag) ?? [])
	const curated = curatedSamples(tag, context)

	for (const usage of orderedUsages) {
		const lookupExamples = preferScriptMatchedExamples(
			postProcessLookupSamples(tag, lookupExamplesForUsage(usage, context), context, usage.script),
			usage.script,
		)
		if (lookupExamples.length === 0) continue

		return resultFor(usage, mergeSamples(tag, curated, lookupExamples))
	}

	const usage = orderedUsages[0]
	if (!usage) return null
	if (curated.length > 0) return resultFor(usage, curated)

	const fallback = fallbackSamples(tag, context)
	return fallback.length > 0 ? resultFor(usage, fallback) : null
}

export { glyphCharactersFromCodePoints } from './cmap-characters'
