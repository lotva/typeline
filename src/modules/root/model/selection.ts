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
	reset(selectAll?: boolean): void
}

const FUNCTIONAL_PRESETS = new Set(['Math', 'Symbols', 'Punctuation'])

export const SelectionModel = createModel<SelectionStore, [ReadonlySignal<FontData | null>]>(
	(fontData) => {
		const selectedLanguages = signal<Set<string>>(new Set())
		const selectedPresets = signal<Set<string>>(new Set())
		const unicodeRange = signal('')
		const manualIncludes = signal<Set<number>>(new Set())
		const manualExcludes = signal<Set<number>>(new Set())

		const punctuationDismissed = signal(false)

		let unicodeRangeSet = new Set<number>()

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

		const hasPunctuationTrigger = computed((): boolean => {
			if (selectedLanguages.value.size > 0) return true
			for (const presetId of selectedPresets.value) {
				if (!FUNCTIONAL_PRESETS.has(presetId)) return true
			}
			return false
		})

		const effectivePresets = computed((): Set<string> => {
			const result = new Set(selectedPresets.value)

			if (hasPunctuationTrigger.value && !punctuationDismissed.value) {
				if (presetCodePointsCache.has('Punctuation')) result.add('Punctuation')
			}

			return result
		})

		const activeCodePoints = computed((): Set<number> => {
			const data = fontData.value
			if (!data) return new Set()

			const result = new Set<number>()

			for (const langId of selectedLanguages.value) {
				const cps = languageCodePointsCache.get(langId)
				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const presetId of effectivePresets.value) {
				const cps = presetCodePointsCache.get(presetId)
				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const cp of unicodeRangeSet) {
				if (fontCodePointsCache.has(cp)) result.add(cp)
			}

			for (const cp of manualIncludes.value) result.add(cp)
			for (const cp of manualExcludes.value) result.delete(cp)

			return result
		})

		const activePresets = computed((): Set<string> => {
			const data = fontData.value
			if (!data) return new Set()

			const active = activeCodePoints.value
			const result = new Set<string>()

			for (const preset of data.presets) {
				if (FUNCTIONAL_PRESETS.has(preset.id)) {
					if (effectivePresets.value.has(preset.id)) result.add(preset.id)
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

		return {
			activeCodePoints,
			activePresets,
			selectedLanguages,
			unicodeRange,

			togglePreset(presetId: string) {
				batch(() => {
					const data = fontData.value
					if (!data) return
					if (!data.presets.some((p) => p.id === presetId)) return

					if (presetId === 'Punctuation') {
						if (activePresets.value.has('Punctuation')) {
							const next = new Set(selectedPresets.value)
							next.delete('Punctuation')
							selectedPresets.value = next
							punctuationDismissed.value = true
						} else {
							const next = new Set(selectedPresets.value)
							next.add('Punctuation')
							selectedPresets.value = next
							punctuationDismissed.value = false

							const presetCPs = presetCodePointsCache.get('Punctuation')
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
						return
					}

					const next = new Set(selectedPresets.value)
					const isEnabling = !next.has(presetId)
					isEnabling ? next.add(presetId) : next.delete(presetId)
					selectedPresets.value = next

					const hasNonFunctional = Array.from(next).some((id) => !FUNCTIONAL_PRESETS.has(id))

					if (!hasNonFunctional && selectedLanguages.value.size === 0) {
						punctuationDismissed.value = false
					}

					if (isEnabling) {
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
				batch(() => {
					const next = new Set(selectedLanguages.value)
					next.has(languageKey) ? next.delete(languageKey) : next.add(languageKey)
					selectedLanguages.value = next

					if (
						next.size === 0 &&
						!Array.from(selectedPresets.value).some((id) => !FUNCTIONAL_PRESETS.has(id))
					) {
						punctuationDismissed.value = false
					}
				})
			},

			toggleCodePoint(codePoint: number) {
				batch(() => {
					const includes = new Set(manualIncludes.value)
					const excludes = new Set(manualExcludes.value)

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

					manualIncludes.value = includes
					manualExcludes.value = excludes
				})
			},

			toggleCodePointsBatch(codePoints: Set<number>, forceInclude: boolean) {
				batch(() => {
					const includes = new Set(manualIncludes.value)
					const excludes = new Set(manualExcludes.value)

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

					manualIncludes.value = includes
					manualExcludes.value = excludes
				})
			},

			setUnicodeRange(string: string) {
				batch(() => {
					const parsed = parseUnicodeRange(string)
					unicodeRangeSet = new Set([...parsed].filter((cp) => fontCodePointsCache.has(cp)))
					unicodeRange.value = string

					const excludes = new Set(manualExcludes.value)
					for (const cp of unicodeRangeSet) excludes.delete(cp)
					manualExcludes.value = excludes
				})
			},

			reset(selectAll = false) {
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
					unicodeRangeSet = new Set()
					unicodeRange.value = ''
					punctuationDismissed.value = false
				})
			},
		}
	},
)
