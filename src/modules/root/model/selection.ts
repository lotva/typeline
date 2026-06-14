import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus/types'

export interface SelectionStore {
	selectedLanguages: ReadonlySignal<Set<string>>
	activeCodePoints: ReadonlySignal<Set<number>>
	activePresets: ReadonlySignal<Set<string>>

	togglePreset(presetId: string): void
	toggleLanguage(languageKey: string): void
	toggleCodePoint(codePoint: number): void
	toggleCodePointsBatch(codePoints: Set<number>, forceInclude: boolean): void
	reset(): void
}

export const SelectionModel = createModel<SelectionStore, [ReadonlySignal<FontData | null>]>(
	(fontData) => {
		const selectedLanguages = signal<Set<string>>(new Set())
		const forcedIncludes = signal<Set<number>>(new Set())
		const forcedExcludes = signal<Set<number>>(new Set())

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
				const cps = languageCodePointsCache.get(langId)
				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const cp of forcedExcludes.value) result.delete(cp)
			for (const cp of forcedIncludes.value) result.add(cp)

			return result
		})

		const ACTIVE_PRESET_COVERAGE_THRESHOLD = 0.5

		const activePresets = computed((): Set<string> => {
			const data = fontData.value
			const active = activeCodePoints.value
			if (!data || active.size === 0) return new Set()

			const codePointsSet = new Set<number>()
			for (const g of data.glyphGroups) for (const gl of g.glyphs) codePointsSet.add(gl.codePoint)

			const result = new Set<string>()

			for (const preset of data.presets) {
				const presetSigCPs = [...preset.codePoints]
				const presetFontCPs = presetSigCPs.filter((cp) => codePointsSet.has(cp))
				if (presetFontCPs.length === 0) continue

				if (!preset.isFunctional) {
					const coverage = presetFontCPs.length / presetSigCPs.length
					if (coverage < ACTIVE_PRESET_COVERAGE_THRESHOLD) continue
				}

				if (presetFontCPs.every((cp) => active.has(cp))) {
					result.add(preset.id)
				}
			}

			return result
		})

		function clearOverridesForLangs(langIds: string[]) {
			const affected = new Set<number>()
			for (const id of langIds) {
				const cps = languageCodePointsCache.get(id)
				if (cps) for (const cp of cps) affected.add(cp)
			}
			if (affected.size === 0) return

			forcedIncludes.value = new Set([...forcedIncludes.value].filter((cp) => !affected.has(cp)))
			forcedExcludes.value = new Set([...forcedExcludes.value].filter((cp) => !affected.has(cp)))
		}

		return {
			activeCodePoints,
			activePresets,
			selectedLanguages,

			togglePreset(presetId: string) {
				batch(() => {
					const data = fontData.value
					if (!data) return

					const preset = data.presets.find((p) => p.id === presetId)
					if (!preset) return

					const isActive = activePresets.value.has(presetId)

					const fontCPSet = new Set<number>()
					for (const g of data.glyphGroups) for (const gl of g.glyphs) fontCPSet.add(gl.codePoint)

					const presetFontCPs = [...preset.codePoints].filter((cp) => fontCPSet.has(cp))

					if (isActive) {
						const langProtected = new Set<number>()
						for (const langId of selectedLanguages.value) {
							const cps = languageCodePointsCache.get(langId)
							if (cps) for (const cp of cps) langProtected.add(cp)
						}

						const presetProtected = new Set<number>()
						for (const other of data.presets) {
							if (other.id === presetId) continue
							if (!activePresets.value.has(other.id)) continue
							for (const cp of other.codePoints) presetProtected.add(cp)
						}

						const includes = new Set(forcedIncludes.value)
						const excludes = new Set(forcedExcludes.value)

						for (const cp of presetFontCPs) {
							if (!langProtected.has(cp) && !presetProtected.has(cp)) {
								includes.delete(cp)
								excludes.add(cp)
							}
						}

						forcedIncludes.value = includes
						forcedExcludes.value = excludes
					} else {
						const includes = new Set(forcedIncludes.value)
						const excludes = new Set(forcedExcludes.value)

						for (const cp of presetFontCPs) {
							excludes.delete(cp)
							includes.add(cp)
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
					clearOverridesForLangs([languageKey])
				})
			},

			toggleCodePoint(codePoint: number) {
				batch(() => {
					const includes = new Set(forcedIncludes.value)
					const excludes = new Set(forcedExcludes.value)

					if (activeCodePoints.value.has(codePoint)) {
						includes.delete(codePoint)
						excludes.add(codePoint)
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

					for (const cp of codePoints) {
						if (forceInclude) {
							excludes.delete(cp)
							includes.add(cp)
						} else {
							includes.delete(cp)
							excludes.add(cp)
						}
					}

					forcedIncludes.value = includes
					forcedExcludes.value = excludes
				})
			},

			reset() {
				batch(() => {
					selectedLanguages.value = new Set()
					forcedIncludes.value = new Set()
					forcedExcludes.value = new Set()
				})
			},
		}
	},
)
