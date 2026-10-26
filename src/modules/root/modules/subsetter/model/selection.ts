import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus/types'

import {
	isValidUnicodeRange,
	parseUnicodeRange,
	serializeUnicodeRange,
} from '../../../lib/unicode-range'

export interface CharactersSettings {
	excludeUnicodeRange: string
	includeUnicodeRange: string
	manualExcludes: string
	manualIncludes: string
	selectedLanguages: readonly string[]
	selectedPresets: readonly string[]
}

export interface CharactersStore {
	selectedLanguages: ReadonlySignal<ReadonlySet<string>>
	activeCodePoints: ReadonlySignal<ReadonlySet<number>>
	activePresets: ReadonlySignal<ReadonlySet<string>>
	excludedCodePoints: ReadonlySignal<ReadonlySet<number>>
	excludeUnicodeRange: ReadonlySignal<string>
	includeUnicodeRange: ReadonlySignal<string>
	settings: ReadonlySignal<CharactersSettings | null>

	applySettings(settings: CharactersSettings): void
	initialize(): void
	togglePreset(presetId: string): void
	toggleLanguage(languageKey: string): void
	toggleCodePoint(codePoint: number): void
	toggleCodePointsBatch(codePoints: ReadonlySet<number>, forceInclude: boolean): void
	setExcludeUnicodeRange(string: string): void
	setIncludeUnicodeRange(string: string): void
	reset(selectAll?: boolean): void
}

const FUNCTIONAL_PRESETS = new Set(['Math', 'Symbols', 'Essentials'])

export const CharactersModel = createModel<CharactersStore, [ReadonlySignal<FontData | null>]>(
	(fontData) => {
		const selectedLanguages = signal<Set<string>>(new Set())
		const selectedPresets = signal<Set<string>>(new Set())

		const includeUnicodeRange = signal('')
		const includeUnicodeRangeSet = signal<Set<number>>(new Set())
		const excludeUnicodeRange = signal('')
		const excludeUnicodeRangeSet = signal<Set<number>>(new Set())

		const manualIncludes = signal<Set<number>>(new Set())
		const manualExcludes = signal<Set<number>>(new Set())

		const isInitialized = signal(false)

		let languageCodePointsCache = new Map<string, Set<number>>()
		let presetCodePointsCache = new Map<string, Set<number>>()
		let fontCodePointsCache = new Set<number>()

		effect(() => {
			const data = fontData.value

			if (!data) {
				languageCodePointsCache = new Map()
				presetCodePointsCache = new Map()
				fontCodePointsCache = new Set()
				return
			}

			languageCodePointsCache = new Map(
				data.scriptGroups.flatMap((group) =>
					group.allLangs.map((lang) => [lang.id, lang.subsetCPs]),
				),
			)

			fontCodePointsCache = new Set()
			for (const group of data.glyphGroups) {
				for (const glyph of group.glyphs) fontCodePointsCache.add(glyph.codePoint)
			}

			presetCodePointsCache = new Map(
				data.presets.map((preset) => [
					preset.id,
					new Set([...preset.codePoints].filter((cp) => fontCodePointsCache.has(cp))),
				]),
			)
		})

		const activeCodePoints = computed((): Set<number> => {
			const data = fontData.value
			if (!data) return new Set()

			const result = new Set<number>()

			for (const langId of selectedLanguages.value) {
				const cps = languageCodePointsCache.get(langId)
				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const presetId of selectedPresets.value) {
				const cps = presetCodePointsCache.get(presetId)
				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const cp of manualIncludes.value) {
				if (fontCodePointsCache.has(cp)) result.add(cp)
			}
			for (const cp of manualExcludes.value) result.delete(cp)

			for (const cp of includeUnicodeRangeSet.value) {
				if (fontCodePointsCache.has(cp)) result.add(cp)
			}
			for (const cp of excludeUnicodeRangeSet.value) result.delete(cp)

			return result
		})

		const settings = computed((): CharactersSettings | null => {
			if (!isInitialized.value) return null

			return {
				excludeUnicodeRange: excludeUnicodeRange.value,
				includeUnicodeRange: includeUnicodeRange.value,
				manualExcludes: serializeUnicodeRange(manualExcludes.value),
				manualIncludes: serializeUnicodeRange(manualIncludes.value),
				selectedLanguages: [...selectedLanguages.value],
				selectedPresets: [...selectedPresets.value],
			}
		})

		const activePresets = computed((): Set<string> => {
			const data = fontData.value
			if (!data) return new Set()

			const active = activeCodePoints.value
			const result = new Set<string>()

			for (const preset of data.presets) {
				if (FUNCTIONAL_PRESETS.has(preset.id)) {
					if (selectedPresets.value.has(preset.id)) result.add(preset.id)
					continue
				}

				const presetFontCPs = presetCodePointsCache.get(preset.id)
				if (!presetFontCPs || presetFontCPs.size === 0) continue

				let allSelected = true
				for (const cp of presetFontCPs) {
					if (!active.has(cp)) {
						allSelected = false
						break
					}
				}
				if (allSelected) result.add(preset.id)
			}

			return result
		})

		function reset(selectAll = false) {
			batch(() => {
				const data = selectAll ? fontData.value : null
				const covered = new Set(data?.presets.flatMap((preset) => [...preset.codePoints]))

				selectedLanguages.value = new Set()
				selectedPresets.value = new Set(data?.presets.map((preset) => preset.id))
				manualIncludes.value = new Set(
					data?.glyphGroups
						.flatMap((group) => group.glyphs.map((glyph) => glyph.codePoint))
						.filter((cp) => !covered.has(cp)),
				)
				manualExcludes.value = new Set()
				includeUnicodeRangeSet.value = new Set()
				includeUnicodeRange.value = ''
				excludeUnicodeRangeSet.value = new Set()
				excludeUnicodeRange.value = ''
				isInitialized.value = true
			})
		}

		return {
			activeCodePoints,
			activePresets,
			excludeUnicodeRange,
			excludedCodePoints: excludeUnicodeRangeSet,
			includeUnicodeRange,
			selectedLanguages,
			settings,

			applySettings(settings: CharactersSettings) {
				batch(() => {
					excludeUnicodeRangeSet.value = parseUnicodeRange(settings.excludeUnicodeRange)
					excludeUnicodeRange.value = settings.excludeUnicodeRange
					includeUnicodeRangeSet.value = parseUnicodeRange(settings.includeUnicodeRange)
					includeUnicodeRange.value = settings.includeUnicodeRange
					manualExcludes.value = parseUnicodeRange(settings.manualExcludes)
					manualIncludes.value = parseUnicodeRange(settings.manualIncludes)
					selectedLanguages.value = new Set(settings.selectedLanguages)
					selectedPresets.value = new Set(settings.selectedPresets)
					isInitialized.value = true
				})
			},

			initialize() {
				if (!isInitialized.value) reset(true)
			},

			reset,

			togglePreset(presetId: string) {
				const data = fontData.value
				if (!data?.presets.some((preset) => preset.id === presetId)) return

				const selected = !selectedPresets.value.has(presetId)
				batch(() => {
					const next = new Set(selectedPresets.value)
					selected ? next.add(presetId) : next.delete(presetId)
					selectedPresets.value = next

					if (selected) {
						const presetCPs = presetCodePointsCache.get(presetId)
						if (presetCPs) {
							const includes = new Set(manualIncludes.value)
							const excludes = new Set(manualExcludes.value)
							for (const cp of presetCPs) {
								includes.delete(cp)
								excludes.delete(cp)
							}
							manualIncludes.value = includes
							manualExcludes.value = excludes
						}
					}
				})
			},

			toggleLanguage(languageKey: string) {
				const next = new Set(selectedLanguages.value)
				const selected = !next.has(languageKey)
				selected ? next.add(languageKey) : next.delete(languageKey)
				selectedLanguages.value = next
			},

			toggleCodePoint(codePoint: number) {
				batch(() => {
					const includes = new Set(manualIncludes.value)
					const excludes = new Set(manualExcludes.value)
					const excludedUnicode = new Set(excludeUnicodeRangeSet.value)

					if (excludedUnicode.delete(codePoint)) {
						excludes.delete(codePoint)
						includes.add(codePoint)
						excludeUnicodeRangeSet.value = excludedUnicode
						excludeUnicodeRange.value = serializeUnicodeRange(excludedUnicode)
						manualIncludes.value = includes
						manualExcludes.value = excludes
						return
					}

					if (activeCodePoints.value.has(codePoint)) {
						includes.delete(codePoint)
						excludes.add(codePoint)

						if (includeUnicodeRangeSet.value.has(codePoint)) {
							const nextUnicodeRange = new Set(includeUnicodeRangeSet.value)
							nextUnicodeRange.delete(codePoint)
							includeUnicodeRangeSet.value = nextUnicodeRange
							includeUnicodeRange.value = serializeUnicodeRange(nextUnicodeRange)
						}
					} else {
						excludes.delete(codePoint)
						includes.add(codePoint)
					}

					manualIncludes.value = includes
					manualExcludes.value = excludes
				})
			},

			toggleCodePointsBatch(codePoints: ReadonlySet<number>, forceInclude: boolean) {
				batch(() => {
					const includes = new Set(manualIncludes.value)
					const excludes = new Set(manualExcludes.value)
					const nextIncludeUnicodeRange = new Set(includeUnicodeRangeSet.value)
					const nextExcludeUnicodeRange = new Set(excludeUnicodeRangeSet.value)

					let includeUnicodeRangeChanged = false
					let excludeUnicodeRangeChanged = false

					for (const codePoint of codePoints) {
						if (forceInclude) {
							excludes.delete(codePoint)
							includes.add(codePoint)
							if (nextExcludeUnicodeRange.delete(codePoint)) {
								excludeUnicodeRangeChanged = true
							}
						} else {
							includes.delete(codePoint)
							excludes.add(codePoint)

							if (nextIncludeUnicodeRange.delete(codePoint)) {
								includeUnicodeRangeChanged = true
							}
						}
					}

					if (includeUnicodeRangeChanged) {
						includeUnicodeRangeSet.value = nextIncludeUnicodeRange
						includeUnicodeRange.value = serializeUnicodeRange(nextIncludeUnicodeRange)
					}

					if (excludeUnicodeRangeChanged) {
						excludeUnicodeRangeSet.value = nextExcludeUnicodeRange
						excludeUnicodeRange.value = serializeUnicodeRange(nextExcludeUnicodeRange)
					}

					manualIncludes.value = includes
					manualExcludes.value = excludes
				})
			},

			setExcludeUnicodeRange(string: string) {
				const normalized = string.replace(/[\n\r\t]+/g, ' ')
				batch(() => {
					excludeUnicodeRange.value = normalized
					if (isValidUnicodeRange(normalized)) {
						excludeUnicodeRangeSet.value = parseUnicodeRange(normalized)
					}
				})
			},

			setIncludeUnicodeRange(string: string) {
				const normalized = string.replace(/[\n\r\t]+/g, ' ')
				batch(() => {
					includeUnicodeRange.value = normalized
					if (isValidUnicodeRange(normalized)) {
						includeUnicodeRangeSet.value = parseUnicodeRange(normalized)
					}
				})
			},
		}
	},
)
