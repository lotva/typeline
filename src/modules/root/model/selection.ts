import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus/types'

import { isValidUnicodeRange, parseUnicodeRange, serializeUnicodeRange } from '../lib/unicode-range'

export interface SelectionSettings {
	manualExcludes: string
	manualIncludes: string
	selectedLanguages: readonly string[]
	selectedPresets: readonly string[]
	unicodeRange: string
}

export interface SelectionStore {
	selectedLanguages: ReadonlySignal<ReadonlySet<string>>
	activeCodePoints: ReadonlySignal<ReadonlySet<number>>
	activePresets: ReadonlySignal<ReadonlySet<string>>
	settings: ReadonlySignal<SelectionSettings | null>
	unicodeRange: ReadonlySignal<string>

	applySettings(settings: SelectionSettings): void
	initialize(): void
	togglePreset(presetId: string): void
	toggleLanguage(languageKey: string): void
	toggleCodePoint(codePoint: number): void
	toggleCodePointsBatch(codePoints: ReadonlySet<number>, forceInclude: boolean): void
	setUnicodeRange(string: string): void
	reset(selectAll?: boolean): void
}

const FUNCTIONAL_PRESETS = new Set(['Math', 'Symbols', 'Punctuation'])

export const SelectionModel = createModel<SelectionStore, [ReadonlySignal<FontData | null>]>(
	(fontData) => {
		const selectedLanguages = signal<Set<string>>(new Set())
		const selectedPresets = signal<Set<string>>(new Set())
		const unicodeRange = signal('')
		const unicodeRangeSet = signal<Set<number>>(new Set())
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

			for (const cp of unicodeRangeSet.value) {
				if (fontCodePointsCache.has(cp)) result.add(cp)
			}

			return result
		})

		const settings = computed((): SelectionSettings | null => {
			if (!isInitialized.value) return null

			return {
				manualExcludes: serializeUnicodeRange(manualExcludes.value),
				manualIncludes: serializeUnicodeRange(manualIncludes.value),
				selectedLanguages: [...selectedLanguages.value],
				selectedPresets: [...selectedPresets.value],
				unicodeRange: unicodeRange.value,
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
				unicodeRangeSet.value = new Set()
				unicodeRange.value = ''
				isInitialized.value = true
			})
		}

		return {
			activeCodePoints,
			activePresets,
			selectedLanguages,
			settings,
			unicodeRange,

			applySettings(settings: SelectionSettings) {
				batch(() => {
					manualExcludes.value = parseUnicodeRange(settings.manualExcludes)
					manualIncludes.value = parseUnicodeRange(settings.manualIncludes)
					selectedLanguages.value = new Set(settings.selectedLanguages)
					selectedPresets.value = new Set(settings.selectedPresets)
					unicodeRangeSet.value = parseUnicodeRange(settings.unicodeRange)
					unicodeRange.value = settings.unicodeRange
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

					if (activeCodePoints.value.has(codePoint)) {
						includes.delete(codePoint)
						excludes.add(codePoint)

						if (unicodeRangeSet.value.has(codePoint)) {
							const nextUnicodeRange = new Set(unicodeRangeSet.value)
							nextUnicodeRange.delete(codePoint)
							unicodeRangeSet.value = nextUnicodeRange
							unicodeRange.value = serializeUnicodeRange(nextUnicodeRange)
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
					const nextUnicodeRange = new Set(unicodeRangeSet.value)

					let unicodeRangeChanged = false

					for (const codePoint of codePoints) {
						if (forceInclude) {
							excludes.delete(codePoint)
							includes.add(codePoint)
						} else {
							includes.delete(codePoint)
							excludes.add(codePoint)

							if (nextUnicodeRange.delete(codePoint)) unicodeRangeChanged = true
						}
					}

					if (unicodeRangeChanged) {
						unicodeRangeSet.value = nextUnicodeRange
						unicodeRange.value = serializeUnicodeRange(nextUnicodeRange)
					}

					manualIncludes.value = includes
					manualExcludes.value = excludes
				})
			},

			setUnicodeRange(string: string) {
				batch(() => {
					unicodeRange.value = string
					if (isValidUnicodeRange(string)) {
						unicodeRangeSet.value = parseUnicodeRange(string)
					}
				})
			},
		}
	},
)
