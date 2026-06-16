import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus/types'

import { parseUnicodeRange, serializeUnicodeRange } from '../lib/unicode-range'

export interface SelectionStore {
	selectedLanguages: ReadonlySignal<Set<string>>
	activeCodePoints: ReadonlySignal<Set<number>>
	activePresets: ReadonlySignal<Set<string>>
	unicodeRange: ReadonlySignal<string>

	togglePreset(presetId: string): void
	toggleLanguage(languageKey: string): void
	toggleCodePoint(codePoint: number): void
	toggleCodePointsBatch(codePoints: Set<number>, forceInclude: boolean): void
	setUnicodeRange(string: string): void
	reset(): void
}

export const SelectionModel = createModel<SelectionStore, [ReadonlySignal<FontData | null>]>(
	(fontData) => {
		const selectedLanguages = signal<Set<string>>(new Set())
		const forcedIncludes = signal<Set<number>>(new Set())
		const forcedExcludes = signal<Set<number>>(new Set())
		const unicodeRange = signal('')

		let unicodeRangeSet = new Set<number>()

		let languageCodePointsCache = new Map<string, Set<number>>()

		effect(() => {
			const data = fontData.value

			if (!data) {
				languageCodePointsCache = new Map()
				return
			}

			languageCodePointsCache = new Map(
				data.scriptGroups.flatMap((group) =>
					group.allLangs.map((lang) => [lang.id, lang.subsetCPs]),
				),
			)
		})

		const activeCodePoints = computed((): Set<number> => {
			const data = fontData.value

			if (!data || selectedLanguages.value.size === 0) {
				return new Set(forcedIncludes.value)
			}

			const result = new Set<number>()

			for (const langId of selectedLanguages.value) {
				const codePoints = languageCodePointsCache.get(langId)
				if (codePoints) for (const codePoint of codePoints) result.add(codePoint)
			}

			for (const codePoint of forcedExcludes.value) result.delete(codePoint)
			for (const codePoint of forcedIncludes.value) result.add(codePoint)

			return result
		})

		const ACTIVE_PRESET_COVERAGE_THRESHOLD = 0.5

		const activePresets = computed((): Set<string> => {
			const data = fontData.value
			const active = activeCodePoints.value
			if (!data || active.size === 0) return new Set()

			const fontCodePoints = new Set<number>()
			for (const group of data.glyphGroups) {
				for (const glyph of group.glyphs) fontCodePoints.add(glyph.codePoint)
			}

			const result = new Set<string>()

			for (const preset of data.presets) {
				const presetCodePoints = [...preset.codePoints]
				const presetFontCodePoints = presetCodePoints.filter((cp) => fontCodePoints.has(cp))

				if (presetFontCodePoints.length === 0) continue

				if (!preset.isFunctional) {
					const coverage = presetFontCodePoints.length / presetCodePoints.length
					if (coverage < ACTIVE_PRESET_COVERAGE_THRESHOLD) continue
				}

				if (presetFontCodePoints.every((cp) => active.has(cp))) {
					result.add(preset.id)
				}
			}

			return result
		})

		function clearOverridesForLanguages(languageKeys: string[]) {
			const affectedCodePoints = new Set<number>()

			for (const key of languageKeys) {
				const codePoints = languageCodePointsCache.get(key)
				if (codePoints) for (const codePoint of codePoints) affectedCodePoints.add(codePoint)
			}

			if (affectedCodePoints.size === 0) return

			forcedIncludes.value = new Set(
				[...forcedIncludes.value].filter((cp) => !affectedCodePoints.has(cp)),
			)
			forcedExcludes.value = new Set(
				[...forcedExcludes.value].filter((cp) => !affectedCodePoints.has(cp)),
			)
		}

		function clearUnicodeRange() {
			unicodeRangeSet = new Set()
			unicodeRange.value = ''
		}

		return {
			activeCodePoints,
			activePresets,
			selectedLanguages,
			unicodeRange,

			togglePreset(presetId: string) {
				batch(() => {
					const data = fontData.value
					if (!data) return

					const preset = data.presets.find((p) => p.id === presetId)
					if (!preset) return

					const isActive = activePresets.value.has(presetId)

					const fontCodePoints = new Set<number>()
					for (const group of data.glyphGroups) {
						for (const glyph of group.glyphs) fontCodePoints.add(glyph.codePoint)
					}

					const presetFontCodePoints = [...preset.codePoints].filter((cp) => fontCodePoints.has(cp))

					clearUnicodeRange()

					if (isActive) {
						const languageProtectedCodePoints = new Set<number>()
						for (const langId of selectedLanguages.value) {
							const codePoints = languageCodePointsCache.get(langId)
							if (codePoints) {
								for (const codePoint of codePoints) languageProtectedCodePoints.add(codePoint)
							}
						}

						const presetProtectedCodePoints = new Set<number>()
						for (const other of data.presets) {
							if (other.id === presetId) continue
							if (!activePresets.value.has(other.id)) continue
							for (const codePoint of other.codePoints) presetProtectedCodePoints.add(codePoint)
						}

						const includes = new Set(forcedIncludes.value)
						const excludes = new Set(forcedExcludes.value)

						for (const codePoint of presetFontCodePoints) {
							if (
								!languageProtectedCodePoints.has(codePoint) &&
								!presetProtectedCodePoints.has(codePoint)
							) {
								includes.delete(codePoint)
								excludes.add(codePoint)
							}
						}

						forcedIncludes.value = includes
						forcedExcludes.value = excludes
					} else {
						const includes = new Set(forcedIncludes.value)
						const excludes = new Set(forcedExcludes.value)

						for (const codePoint of presetFontCodePoints) {
							excludes.delete(codePoint)
							includes.add(codePoint)
						}

						forcedIncludes.value = includes
						forcedExcludes.value = excludes
					}
				})
			},

			toggleLanguage(languageKey: string) {
				batch(() => {
					const next = new Set(selectedLanguages.value)
					next.has(languageKey) ? next.delete(languageKey) : next.add(languageKey)
					selectedLanguages.value = next
					clearOverridesForLanguages([languageKey])
				})
			},

			toggleCodePoint(codePoint: number) {
				batch(() => {
					const includes = new Set(forcedIncludes.value)
					const excludes = new Set(forcedExcludes.value)

					if (activeCodePoints.value.has(codePoint)) {
						includes.delete(codePoint)
						excludes.add(codePoint)

						if (unicodeRangeSet.has(codePoint)) {
							unicodeRangeSet.delete(codePoint)
							unicodeRange.value = serializeUnicodeRange(unicodeRangeSet)
						}
					} else {
						excludes.delete(codePoint)
						includes.add(codePoint)
					}

					forcedIncludes.value = includes
					forcedExcludes.value = excludes
				})
			},

			toggleCodePointsBatch(codePoints: Set<number>, forceInclude: boolean) {
				batch(() => {
					const includes = new Set(forcedIncludes.value)
					const excludes = new Set(forcedExcludes.value)

					let unicodeRangeChanged = false

					for (const codePoint of codePoints) {
						if (forceInclude) {
							excludes.delete(codePoint)
							includes.add(codePoint)
						} else {
							includes.delete(codePoint)
							excludes.add(codePoint)

							if (unicodeRangeSet.has(codePoint)) {
								unicodeRangeSet.delete(codePoint)
								unicodeRangeChanged = true
							}
						}
					}

					if (unicodeRangeChanged) {
						unicodeRange.value = serializeUnicodeRange(unicodeRangeSet)
					}

					forcedIncludes.value = includes
					forcedExcludes.value = excludes
				})
			},

			setUnicodeRange(string: string) {
				batch(() => {
					const nextCodePoints = parseUnicodeRange(string)

					const includes = new Set(forcedIncludes.value)
					const excludes = new Set(forcedExcludes.value)

					for (const codePoint of unicodeRangeSet) {
						if (!nextCodePoints.has(codePoint)) includes.delete(codePoint)
					}

					for (const codePoint of nextCodePoints) {
						excludes.delete(codePoint)
						includes.add(codePoint)
					}

					unicodeRangeSet = nextCodePoints
					unicodeRange.value = string

					forcedIncludes.value = includes
					forcedExcludes.value = excludes
				})
			},

			reset() {
				batch(() => {
					selectedLanguages.value = new Set()
					forcedIncludes.value = new Set()
					forcedExcludes.value = new Set()
					unicodeRangeSet = new Set()
					unicodeRange.value = ''
				})
			},
		}
	},
)
