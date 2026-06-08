import { batch, computed, createModel, effect, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus'

export interface SelectionStore {
	selectedLanguages: ReadonlySignal<Set<string>>
	activeCodePoints: ReadonlySignal<Set<number>>

	toggleScript(scriptKey: string): void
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

		let languageCodePointSets = new Map<string, Set<number>>()

		effect(() => {
			const data = fontData.value

			if (!data) {
				languageCodePointSets = new Map()
				return
			}

			languageCodePointSets = new Map(
				data.scriptTree.flatMap((script) =>
					script.languages.map((language) => [language.key, new Set(language.codePoints)]),
				),
			)
		})

		const activeCodePoints = computed((): Set<number> => {
			const data = fontData.value

			if (!data || selectedLanguages.value.size === 0) {
				return new Set(forcedIncludes.value)
			}

			const resultSet = new Set<number>()

			for (const script of data.scriptTree) {
				for (const language of script.languages) {
					if (selectedLanguages.value.has(language.key)) {
						const points = languageCodePointSets.get(language.key) ?? []
						for (const codePoint of points) {
							resultSet.add(codePoint)
						}
					}
				}
			}

			for (const codePoint of forcedExcludes.value) resultSet.delete(codePoint)
			for (const codePoint of forcedIncludes.value) resultSet.add(codePoint)

			return resultSet
		})

		function getLanguageKeysByScript(scriptKey: string): string[] {
			return (
				fontData.value?.scriptTree
					.find((script) => script.scriptKey === scriptKey)
					?.languages.map((language) => language.key) ?? []
			)
		}

		function clearOverridesForLanguages(languageKeys: string[]) {
			const affectedCodePoints = new Set(
				languageKeys.flatMap((key) => [...(languageCodePointSets.get(key) ?? [])]),
			)

			if (affectedCodePoints.size === 0) return

			forcedIncludes.value = new Set(
				[...forcedIncludes.value].filter((cp) => !affectedCodePoints.has(cp)),
			)
			forcedExcludes.value = new Set(
				[...forcedExcludes.value].filter((cp) => !affectedCodePoints.has(cp)),
			)
		}

		return {
			selectedLanguages,
			activeCodePoints,

			toggleScript(scriptKey: string) {
				batch(() => {
					const languageKeys = getLanguageKeysByScript(scriptKey)
					const isAllSelected = languageKeys.every((key) => selectedLanguages.value.has(key))

					const next = new Set(selectedLanguages.value)
					languageKeys.forEach((key) => (isAllSelected ? next.delete(key) : next.add(key)))

					selectedLanguages.value = next
					clearOverridesForLanguages(languageKeys)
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

					for (const codePoint of codePoints) {
						if (forceInclude) {
							excludes.delete(codePoint)
							includes.add(codePoint)
						} else {
							includes.delete(codePoint)
							excludes.add(codePoint)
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
