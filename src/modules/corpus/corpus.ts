import type { GlyphDataIndex, LanguageMeta } from './output/glyph-tables'
import type { FontData, GlyphGroup, LangNode, PresetNode, ScriptGroup } from './types'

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
	return typeof value === 'object' && value !== null && 'presets' in value && 'languages' in value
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
		return {
			glyphGroups: this._buildGlyphGroups(codePoints),
			presets: this._buildPresets(codePoints),
			scriptGroups: this._buildScriptGroups(codePoints),
		}
	}

	private static readonly PRESET_COVERAGE_THRESHOLD = 0.5
	private static readonly FUNCTIONAL_PRESETS = new Set(['Math', 'Symbols', 'Punctuation'])

	private _buildPresets(fontCPs: Set<number>): PresetNode[] {
		const { punctuation } = this.meta
		const result: PresetNode[] = []

		for (const [presetId, preset] of Object.entries(this.meta.presets)) {
			const presetCPs = [...preset.codePoints].map((c) => c.codePointAt(0)!)
			const inFont = presetCPs.filter((cp) => fontCPs.has(cp))

			if (inFont.length === 0) continue

			const isFunctional = Corpus.FUNCTIONAL_PRESETS.has(presetId)

			if (!isFunctional) {
				const coverage = inFont.length / presetCPs.length
				if (coverage < Corpus.PRESET_COVERAGE_THRESHOLD) continue
			}

			const codePointsToAdd = isFunctional
				? presetCPs
				: [
						...presetCPs,
						...[...(punctuation.perScript[preset.group] ?? '')].map((c) => c.codePointAt(0)!),
					].filter((cp) => fontCPs.has(cp))

			result.push({
				codePoints: new Set(codePointsToAdd),
				group: preset.group,
				id: presetId,
				isFunctional,
				label: preset.label,
			})
		}

		return result
	}

	private _buildScriptGroups(fontCPs: Set<number>): ScriptGroup[] {
		const { languages, punctuation } = this.meta
		const byPreset = new Map<string, LangNode[]>()

		for (const [langId, lang] of Object.entries(languages)) {
			for (const node of this._buildLangNodes(langId, lang, fontCPs, punctuation)) {
				if (!byPreset.has(node.topPreset)) byPreset.set(node.topPreset, [])
				byPreset.get(node.topPreset)!.push(node)
			}
		}

		const result: ScriptGroup[] = []

		for (const [presetId, langNodes] of byPreset) {
			langNodes.sort((a, b) => {
				const aBase = a.id.replace('__aux', '')
				const bBase = b.id.replace('__aux', '')

				if (aBase !== bBase) return 0

				return a.id.endsWith('__aux') ? 1 : -1
			})

			result.push({
				allLangs: langNodes,
				presetId,
				showAll: langNodes.length <= 8,
				topLangs: langNodes.filter((l) => l.isTop),
				totalSupported: langNodes.filter((l) => l.supported && !l.id.endsWith('__aux')).length,
			})
		}

		return result.toSorted((a, b) => b.totalSupported - a.totalSupported)
	}

	private static readonly MEANINGFUL_AUX_THRESHOLD = 4

	private _buildLangNodes(
		langId: string,
		lang: LanguageMeta,
		fontCPs: Set<number>,
		punctuation: {
			common: string
			perScript: Record<string, string>
			perLanguage: Record<string, string>
		},
	): LangNode[] {
		const nodes: LangNode[] = []

		const baseCPs = [...lang.base].map((c) => c.codePointAt(0)!)
		const baseSupported = baseCPs.every((cp) => fontCPs.has(cp))

		if (!baseSupported) return nodes

		const punctStr =
			punctuation.common +
			(punctuation.perScript[lang.topPreset.toLowerCase()] ?? '') +
			(punctuation.perLanguage[langId] ?? '')
		const punctCPs = [...new Set([...punctStr].map((c) => c.codePointAt(0)!))]
		const baseCPSet = new Set(baseCPs)

		const auxNewCPs: number[] = []
		if (lang.auxiliary) {
			const seen = new Set<number>()
			for (const ch of lang.auxiliary) {
				const cp = ch.codePointAt(0)!

				if (seen.has(cp)) continue
				seen.add(cp)

				if (baseCPSet.has(cp)) continue

				if (cp < 0x0020) continue
				if (cp >= 0x200b && cp <= 0x200f) continue
				if (cp === 0xfeff) continue

				if (cp >= 0x0300 && cp <= 0x036f) continue
				if (cp >= 0x1dc0 && cp <= 0x1dff) continue
				if (cp >= 0x20d0 && cp <= 0x20ff) continue
				if (cp >= 0xfe20 && cp <= 0xfe2f) continue

				auxNewCPs.push(cp)
			}
		}

		const auxInFont = auxNewCPs.filter((cp) => fontCPs.has(cp))
		const isMeaningfulAux = auxInFont.length >= Corpus.MEANINGFUL_AUX_THRESHOLD

		const baseSubsetCPs = new Set(
			[...baseCPs, ...punctCPs, ...(isMeaningfulAux ? [] : auxInFont)].filter((cp) =>
				fontCPs.has(cp),
			),
		)

		nodes.push({
			id: langId,
			isTop: lang.isTop,
			label: lang.label,
			population: lang.population,
			subsetCPs: baseSubsetCPs,
			supported: true,
			topPreset: lang.topPreset,
		})

		if (isMeaningfulAux) {
			nodes.push({
				id: `${langId}__aux`,
				isTop: false,
				label: `${lang.label} Auxiliary`,
				population: lang.population,
				subsetCPs: new Set([...auxInFont, ...punctCPs].filter((cp) => fontCPs.has(cp))),
				supported: auxInFont.length === auxNewCPs.length,
				topPreset: lang.topPreset,
			})
		}

		return nodes
	}

	private _buildGlyphGroups(codePoints: Set<number>): GlyphGroup[] {
		const sorted = [...codePoints].toSorted((a, b) => a - b)
		const metaMap = this.index.lookupMany(sorted)
		const groups = new Map<string, GlyphGroup>()

		for (const cp of sorted) {
			const m = metaMap.get(cp)
			const script = m?.script ?? null
			const category = m?.category ?? 'Uncategorised'
			const isLetter = category === 'Letter' || category === 'Mark'
			const key = isLetter && script ? `script:${script}` : `cat:${category}`

			if (!groups.has(key)) {
				const label =
					isLetter && script
						? (this.meta.presets[this._scriptToPreset(script)]?.label ?? script)
						: category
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

	private _scriptToPreset(script: string): string {
		const map: Record<string, string> = {
			arabic: 'Arabic',
			armenian: 'Armenian',
			bengali: 'Bengali',
			cyrillic: 'Cyrillic',
			devanagari: 'Devanagari',
			ethiopic: 'Ethiopic',
			georgian: 'Georgian',
			greek: 'Greek',
			gujarati: 'Gujarati',
			gurmukhi: 'Gurmukhi',
			han: 'Han',
			hangul: 'Hangul',
			hebrew: 'Hebrew',
			kana: 'Kana',
			kannada: 'Kannada',
			khmer: 'Khmer',
			lao: 'Lao',
			latin: 'Latin',
			malayalam: 'Malayalam',
			myanmar: 'Myanmar',
			oriya: 'Oriya',
			sinhala: 'Sinhala',
			tamil: 'Tamil',
			telugu: 'Telugu',
			thai: 'Thai',
			tibetan: 'Tibetan',
			tifinagh: 'Tifinagh',
		}
		return map[script] ?? script
	}
}

const initPromise = Corpus.initialize()
export const getCorpus = () => initPromise
