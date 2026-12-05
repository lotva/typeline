import { computed, createModel, signal, type ReadonlySignal } from '@preact/signals'

import type { FontData } from '@/modules/corpus/types'

import { isRecord, isStringArray } from '@/common/lib/guards'
import { jsonCodec } from '@/common/lib/storage-codec'
import { toggleSet } from '@/common/lib/toggle-set'

import { parseUnicodeRange, serializeUnicodeRange } from '../../../lib/unicode-range'
import { resolveActivePresets, selectionIndex } from '../lib/selection-index'
import { ManualSelectionModel } from './manual-selection'
import { UnicodeRangeModel } from './unicode-range'

export interface CharactersSettings {
	excludeUnicodeRange: string
	includeUnicodeRange: string

	manualExcludes: string
	manualIncludes: string

	selectedLanguages: readonly string[]
	selectedPresets: readonly string[]
}

function isCharactersSettings(value: unknown): value is CharactersSettings {
	if (!isRecord(value)) return false

	return (
		typeof value.excludeUnicodeRange === 'string' &&
		typeof value.includeUnicodeRange === 'string' &&
		typeof value.manualExcludes === 'string' &&
		typeof value.manualIncludes === 'string' &&
		isStringArray(value.selectedLanguages) &&
		isStringArray(value.selectedPresets)
	)
}

export const charactersCodec = jsonCodec(isCharactersSettings)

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

export const CharactersModel = createModel<CharactersStore, [ReadonlySignal<FontData | null>]>(
	(fontData) => {
		const selectedLanguages = signal<Set<string>>(new Set())
		const selectedPresets = signal<Set<string>>(new Set())

		const included = new UnicodeRangeModel()
		const excluded = new UnicodeRangeModel()

		const manual = new ManualSelectionModel()

		const isInitialized = signal(false)

		const index = computed(() => selectionIndex(fontData.value))

		const activeCodePoints = computed((): Set<number> => {
			const data = fontData.value

			if (!data) return new Set()

			const result = new Set<number>()
			const { codePoints, languages, presets } = index.value

			for (const langId of selectedLanguages.value) {
				const cps = languages.get(langId)

				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const presetId of selectedPresets.value) {
				const cps = presets.get(presetId)

				if (cps) for (const cp of cps) result.add(cp)
			}

			for (const cp of manual.includes.value) {
				if (codePoints.has(cp)) result.add(cp)
			}
			for (const cp of manual.excludes.value) result.delete(cp)

			for (const cp of included.codePoints.value) {
				if (codePoints.has(cp)) result.add(cp)
			}
			for (const cp of excluded.codePoints.value) result.delete(cp)

			return result
		})

		const settings = computed((): CharactersSettings | null => {
			if (!isInitialized.value) return null

			return {
				excludeUnicodeRange: excluded.text.value,
				includeUnicodeRange: included.text.value,

				manualExcludes: serializeUnicodeRange(manual.excludes.value),
				manualIncludes: serializeUnicodeRange(manual.includes.value),

				selectedLanguages: [...selectedLanguages.value],
				selectedPresets: [...selectedPresets.value],
			}
		})

		const activePresets = computed(() =>
			resolveActivePresets(index.value.presets, selectedPresets.value, activeCodePoints.value),
		)

		function reset(selectAll = false) {
			const data = selectAll ? fontData.value : null
			const covered = new Set(data?.presets.flatMap((preset) => [...preset.codePoints]))

			selectedLanguages.value = new Set()
			selectedPresets.value = new Set(data?.presets.map((preset) => preset.id))

			manual.clear()

			if (data) {
				const uncovered = data.glyphGroups
					.flatMap((group) => group.glyphs.map((glyph) => glyph.codePoint))
					.filter((cp) => !covered.has(cp))

				manual.set(uncovered, true)
			}

			included.restore('')
			excluded.restore('')

			isInitialized.value = true
		}

		function setCodePoints(codePoints: ReadonlySet<number>, include: boolean) {
			manual.set(codePoints, include)

			if (include) excluded.remove(codePoints)
			else included.remove(codePoints)
		}

		return {
			activeCodePoints,
			activePresets,

			excludeUnicodeRange: excluded.text,
			excludedCodePoints: excluded.codePoints,
			includeUnicodeRange: included.text,

			selectedLanguages,

			setExcludeUnicodeRange: excluded.setText,
			setIncludeUnicodeRange: included.setText,

			settings,

			toggleCodePointsBatch: setCodePoints,

			applySettings(settings: CharactersSettings) {
				excluded.restore(settings.excludeUnicodeRange)
				included.restore(settings.includeUnicodeRange)

				manual.restore(
					parseUnicodeRange(settings.manualIncludes),
					parseUnicodeRange(settings.manualExcludes),
				)

				selectedLanguages.value = new Set(settings.selectedLanguages)
				selectedPresets.value = new Set(settings.selectedPresets)

				isInitialized.value = true
			},

			initialize() {
				if (!isInitialized.value) reset(true)
			},

			reset,

			togglePreset(presetId: string) {
				const data = fontData.value
				if (!data?.presets.some((preset) => preset.id === presetId)) return

				const selected = !selectedPresets.value.has(presetId)

				selectedPresets.value = toggleSet(selectedPresets.value, presetId)

				if (selected) {
					const presetCPs = index.value.presets.get(presetId)

					if (presetCPs) manual.remove(presetCPs)
				}
			},

			toggleLanguage(languageKey: string) {
				selectedLanguages.value = toggleSet(selectedLanguages.value, languageKey)
			},

			toggleCodePoint(codePoint: number) {
				const include =
					excluded.codePoints.value.has(codePoint) || !activeCodePoints.value.has(codePoint)

				setCodePoints(new Set([codePoint]), include)
			},
		}
	},
)
