import { URLS } from '@/common/config'

import type { GlyphDataIndex, LanguageMeta, PresetMeta } from './glyph-tables.gen'
import type { FontData, GlyphGroup, LangNode, PresetNode, ScriptGroup } from './types'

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

function expandRanges(ranges: PresetMeta['ranges'], available?: ReadonlySet<number>): number[] {
	const codePoints = []
	for (const [start, end] of ranges) {
		for (let codePoint = start; codePoint <= end; codePoint++) {
			if (!available || available.has(codePoint)) codePoints.push(codePoint)
		}
	}
	return codePoints
}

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
			glyphGroups: this.buildGlyphGroups(codePoints),
			presets: this.buildPresets(codePoints),
			scriptGroups: this.buildScriptGroups(codePoints),
		}
	}

	private static readonly PRESET_COVERAGE_THRESHOLD = 0.5
	private static readonly PRESET_MIN_MATCH_COUNT = 30
	private static readonly FUNCTIONAL_PRESETS = new Set(['Math', 'Symbols', 'Essentials'])

	private buildPresets(fontCPs: Set<number>): PresetNode[] {
		const { punctuation } = this.meta
		const result: PresetNode[] = []

		for (const [presetId, preset] of Object.entries(this.meta.presets)) {
			const inFont = expandRanges(preset.ranges, fontCPs)

			if (inFont.length === 0) continue

			const isFunctional = Corpus.FUNCTIONAL_PRESETS.has(presetId)

			if (!isFunctional) {
				const coverage = inFont.length / preset.codePointCount
				const meetsCoverage = coverage >= Corpus.PRESET_COVERAGE_THRESHOLD
				const meetsMinCount = inFont.length >= Corpus.PRESET_MIN_MATCH_COUNT
				if (!meetsCoverage && !meetsMinCount) continue
			}

			const ownsScriptPunctuation = presetId.toLowerCase().replaceAll(' ', '_') === preset.group

			const codePointsToAdd = isFunctional
				? expandRanges(preset.ranges)
				: [
						...inFont,
						...Array.from(
							ownsScriptPunctuation ? (punctuation.perScript[preset.group] ?? '') : '',
							(c) => c.codePointAt(0)!,
						),
					].filter((cp) => fontCPs.has(cp))

			result.push({
				codePoints: new Set(codePointsToAdd),
				description: preset.description,
				group: preset.group,
				id: presetId,
				isFunctional,
				label: preset.label,
			})
		}

		return result
	}

	private buildScriptGroups(fontCPs: Set<number>): ScriptGroup[] {
		const { languages } = this.meta
		const byPreset = new Map<string, LangNode[]>()

		for (const [langId, lang] of Object.entries(languages)) {
			for (const node of this.buildLangNodes(langId, lang, fontCPs)) {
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

	private buildLangNodes(langId: string, lang: LanguageMeta, fontCPs: Set<number>): LangNode[] {
		const nodes: LangNode[] = []

		const baseCPs = Array.from(lang.base, (c) => c.codePointAt(0)!)
		const markCPs = Array.from(lang.marks ?? '', (c) => c.codePointAt(0)!)
		const requiredCPs = [...baseCPs, ...markCPs]
		const baseSupported = requiredCPs.every((cp) => fontCPs.has(cp))

		if (!baseSupported) return nodes

		const baseCPSet = new Set(requiredCPs)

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
		const punctCPs = this.punctuationCPs(langId, lang.topPreset, fontCPs)
		const optionalCPs = lang.optional
			? Array.from(lang.optional, (c) => c.codePointAt(0)!).filter(
					(cp) => fontCPs.has(cp) && !baseCPSet.has(cp),
				)
			: []

		const baseSubsetCPs = new Set([...requiredCPs, ...punctCPs, ...optionalCPs])

		nodes.push({
			id: langId,
			isTop: lang.isTop,
			label: lang.label,
			population: lang.population,
			subsetCPs: baseSubsetCPs,
			supported: true,
			topPreset: lang.topPreset,
		})

		if (auxInFont.length > 0) {
			nodes.push({
				id: `${langId}__aux`,
				isTop: false,
				label: `${lang.label} Auxiliary`,
				population: lang.population,
				subsetCPs: new Set(auxInFont),
				supported: auxInFont.length === auxNewCPs.length,
				topPreset: lang.topPreset,
			})
		}

		return nodes
	}

	private punctuationCPs(langId: string, topPreset: string, fontCPs: Set<number>): number[] {
		const { punctuation, presets } = this.meta
		const group = presets[topPreset]?.group
		const chars = (punctuation.perScript[group] ?? '') + (punctuation.perLanguage[langId] ?? '')

		const cps: number[] = []
		const seen = new Set<number>()
		for (const ch of chars) {
			const cp = ch.codePointAt(0)!
			if (seen.has(cp) || !fontCPs.has(cp)) continue
			seen.add(cp)
			cps.push(cp)
		}
		return cps
	}

	private buildGlyphGroups(codePoints: Set<number>): GlyphGroup[] {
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
						? (this.meta.presets[this.scriptToPreset(script)]?.label ?? script)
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
			if (a.label === 'Latin') return -1
			if (b.label === 'Latin') return 1

			const aIsCat = CATEGORY_ORDER.includes(a.label)
			const bIsCat = CATEGORY_ORDER.includes(b.label)

			if (!aIsCat && !bIsCat) return b.glyphs.length - a.glyphs.length

			if (!aIsCat) return -1
			if (!bIsCat) return 1

			return CATEGORY_ORDER.indexOf(a.label) - CATEGORY_ORDER.indexOf(b.label)
		})
	}

	private scriptToPreset(script: string): string {
		const map: Record<string, string> = {
			adlam: 'Adlam',
			arabic: 'Arabic',
			armenian: 'Armenian',
			balinese: 'Balinese',
			bamum: 'Bamum',
			batak: 'Batak',
			bengali: 'Bengali',
			buginese: 'Buginese',
			chakma: 'Chakma',
			cherokee: 'Cherokee',
			cyrillic: 'Cyrillic',
			devanagari: 'Devanagari',
			ethiopic: 'Ethiopic',
			georgian: 'Georgian',
			greek: 'Greek',
			gujarati: 'Gujarati',
			gurmukhi: 'Gurmukhi',
			han: 'Han',
			hangul: 'Hangul',
			hanunoo: 'Hanunoo',
			hebrew: 'Hebrew',
			javanese: 'Javanese',
			kana: 'Kana',
			kannada: 'Kannada',
			khmer: 'Khmer',
			lao: 'Lao',
			latin: 'Latin',
			malayalam: 'Malayalam',
			mongolian: 'Mongolian',
			myanmar: 'Myanmar',
			nandinagari: 'Nandinagari',
			nko: 'Nko',
			ol_chiki: 'Ol Chiki',
			oriya: 'Oriya',
			sinhala: 'Sinhala',
			sundanese: 'Sundanese',
			sunuwar: 'Sunuwar',
			syriac: 'Syriac',
			tai_tham: 'Tai Tham',
			tamil: 'Tamil',
			tangsa: 'Tangsa',
			telugu: 'Telugu',
			thaana: 'Thaana',
			thai: 'Thai',
			tibetan: 'Tibetan',
			tifinagh: 'Tifinagh',
			toto: 'Toto',
			vai: 'Vai',
			yi: 'Yi',
		}
		return map[script] ?? script
	}
}

let initPromise: Promise<Corpus> | null = null

export function getCorpus() {
	return (initPromise ??= Corpus.initialize().catch((error) => {
		initPromise = null
		throw error
	}))
}
