import type { GlyphDataIndex } from './output/glyph-tables'
import type { FontData, GlyphGroup, LangNode, ScriptTreeNode } from './types'

import { URLS } from './config'
import { GlyphIndex } from './glyph-index'

const CATEGORY_ORDER = [
	'Number',
	'Punctuation',
	'Symbol',
	'Mark',
	'Separator',
	'Other',
	'Uncategorised',
]

function isGlyphDataIndex(value: unknown): value is GlyphDataIndex {
	return typeof value === 'object' && value !== null && 'scripts' in value
}

export class Corpus {
	private constructor(
		private readonly index: GlyphIndex,
		private readonly meta: GlyphDataIndex,
	) {}

	static async initialize(): Promise<Corpus> {
		const [index, meta] = await Promise.all([
			GlyphIndex.initialize(),
			fetch(URLS.SCRIPT_META).then(async (r) => {
				if (!r.ok) {
					throw new Error(`Failed to load script meta: ${r.status}`)
				}

				const data = await r.json()

				if (!isGlyphDataIndex(data)) {
					throw new Error('Invalid script meta format')
				}

				return data
			}),
		])
		return new Corpus(index, meta)
	}

	analyze(codePoints: Set<number>): FontData {
		const result = {
			glyphGroups: this._buildGlyphGroups(codePoints),
			scriptTree: this._buildScriptTree(codePoints),
		}

		return result
	}

	private _buildScriptTree(codePoints: Set<number>): ScriptTreeNode[] {
		const result: ScriptTreeNode[] = []

		for (const [scriptKey, scriptData] of Object.entries(this.meta.scripts)) {
			const languages: LangNode[] = []

			for (const [langKey, lang] of Object.entries(scriptData.languages)) {
				const total = lang.required.length
				const covered = lang.required.filter((cp: number) => codePoints.has(cp)).length
				if (covered === 0) continue

				languages.push({
					codePoints: lang.requiredWithPunct.filter((cp: number) => codePoints.has(cp)),
					coverage: covered / total,
					key: langKey,
					label: lang.label,
					supported: covered === total,
				})
			}

			if (languages.length === 0) continue

			languages.sort((a, b) =>
				a.supported !== b.supported ? (a.supported ? -1 : 1) : b.coverage - a.coverage,
			)

			result.push({
				glyphCount: scriptData.codePoints.filter((cp: number) => codePoints.has(cp)).length,
				label: scriptData.label,
				languages,
				scriptKey,
			})
		}

		return result.toSorted((a, b) => b.glyphCount - a.glyphCount)
	}

	private _buildGlyphGroups(codePoints: Set<number>): GlyphGroup[] {
		const sortedCodePoints = [...codePoints].toSorted((a, b) => a - b)
		const metaMap = this.index.lookupMany(sortedCodePoints)
		const groups = new Map<string, GlyphGroup>()

		for (const cp of sortedCodePoints) {
			const m = metaMap.get(cp)
			const script = m?.script ?? null
			const category = m?.category ?? 'Uncategorised'
			const isLetter = category === 'Letter' || category === 'Mark'

			const key = isLetter && script ? `script:${script}` : `cat:${category}`

			if (!groups.has(key)) {
				const label = isLetter && script ? (this.meta.scripts[script]?.label ?? script) : category
				groups.set(key, { glyphs: [], label })
			}

			groups.get(key)!.glyphs.push({
				category,
				char: String.fromCodePoint(cp),
				codePoint: cp,
				script,
				subCategory: m?.subCategory ?? null,
				unicode: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
			})
		}

		return [...groups.values()].toSorted((a, b) => {
			const aIsCat = CATEGORY_ORDER.includes(a.label)
			const bIsCat = CATEGORY_ORDER.includes(b.label)

			if (!aIsCat && !bIsCat) return b.glyphs.length - a.glyphs.length

			if (!aIsCat) return -1
			if (!bIsCat) return 1

			return CATEGORY_ORDER.indexOf(a.label) - CATEGORY_ORDER.indexOf(b.label)
		})
	}
}

const initPromise = Corpus.initialize()
export const getCorpus = () => initPromise
