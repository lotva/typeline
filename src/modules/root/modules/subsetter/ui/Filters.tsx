import { useSignal, type ReadonlySignal, type Signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { CheckboxOptionList } from '@/common/ui/CheckboxOptionList'
import { Textarea } from '@/common/ui/Textarea'
import { savedPresetStore } from '@/modules/root/model/saved-presets'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'
import { SelectionActions } from '@/modules/root/ui/SelectionActions'
import workspaceCard from '@/modules/root/ui/WorkspaceCard.module.css'

import { isValidUnicodeRange, parseUnicodeRange } from '../../../lib/unicode-range'
import { EXCLUDE_UNICODES_INPUT_ID } from '../lib/exclude-unicodes'
import s from './Filters.module.css'
import { LanguagesFilter } from './LanguagesFilter'
import { CorpusPresetItem } from './presets/CorpusPresetItem'
import { CustomPresetItem } from './presets/CustomPresetItem'

function UnicodeRangeInput({
	description,
	id,
	isInvalid,
	label,
	mode,
	onChange,
	value,
}: {
	description?: string
	id?: string
	isInvalid: Signal<boolean>
	label: string
	mode: 'exclude' | 'include'
	onChange(value: string): void
	value: ReadonlySignal<string>
}) {
	const inputId = id ?? `${mode}-unicodes`
	const descriptionId = description ? `${mode}-unicodes-description` : undefined

	const onInput = (e: Event) => {
		if (!(e.target instanceof HTMLTextAreaElement)) return
		isInvalid.value = false
		onChange(e.target.value)
	}

	const onBlur = (e: FocusEvent) => {
		if (!(e.target instanceof HTMLTextAreaElement)) return

		const value = e.target.value
		if (!value) return

		const valid = isValidUnicodeRange(value)
		isInvalid.value = !valid

		if (valid) {
			trackEvent('unicode-range-applied', {
				characters: parseUnicodeRange(value).size,
				mode,
			})
		} else {
			trackEvent('unicode-range-rejected', { mode })
		}
	}

	return (
		<div class={s['unicode-range']}>
			<label
				class={merge(s['field-label'], 'has-compensator')}
				for={inputId}
			>
				{label}
			</label>

			{description && (
				<span
					id={descriptionId}
					class="visually-hidden"
				>
					{description}
				</span>
			)}

			<Textarea
				id={inputId}
				class="mt-1g"
				placeholder="U+410-451, abc"
				title={description}
				aria-describedby={descriptionId}
				value={value}
				aria-invalid={isInvalid.value || undefined}
				onInput={onInput}
				onBlur={onBlur}
				onKeyDown={(event) => {
					if (event.key !== 'Enter' || event.isComposing) return
					event.preventDefault()
				}}
			/>
		</div>
	)
}

function saveSelectionAsPreset() {
	const activePresets = selectionStore.activePresets.value
	const presetLabels =
		workspaceStore.fontData.value?.presets
			.filter((preset) => activePresets.has(preset.id))
			.map((preset) => preset.label) ?? []

	savedPresetStore.save({
		codePoints: selectionStore.activeCodePoints.value,
		presetLabels,
	})
}

export function Filters() {
	const isExcludeUnicodeRangeInvalid = useSignal(false)
	const isIncludeUnicodeRangeInvalid = useSignal(false)

	useEffect(function connectSavedPresets() {
		savedPresetStore.load()
		return savedPresetStore.subscribe()
	}, [])

	if (!workspaceStore.fontData.value) return null

	return (
		<search
			class={s.root}
			aria-labelledby="character-controls"
		>
			<h2
				id="character-controls"
				class="visually-hidden"
			>
				Character controls
			</h2>

			<fieldset class={merge(s.fieldset, workspaceCard.card)}>
				<legend class="visually-hidden">Character selection</legend>
				<div class={s['preset-header']}>
					<span class={merge(s.legend, 'has-compensator')}>Presets</span>

					<Button
						class={s['add-preset']}
						data-add-preset=""
						size="s"
						color="secondary"
						modifier="inline-on-desktop"
						blockBleed
						aria-label="Save current selection as preset"
						onClick={saveSelectionAsPreset}
						disabled={selectionStore.activeCodePoints.value.size === 0}
					>
						<span aria-hidden="true">+</span>{' '}
						<span
							class={s['add-preset-text']}
							aria-hidden="true"
						>
							Preset
						</span>
					</Button>
				</div>

				<CheckboxOptionList class={s.presets}>
					{workspaceStore.fontData.value.presets.map((preset) => (
						<CorpusPresetItem
							key={preset.id}
							presetId={preset.id}
							label={preset.label}
							description={preset.description}
						/>
					))}
					{savedPresetStore.presets.value.map((preset) => (
						<CustomPresetItem
							key={preset.id}
							preset={preset}
						/>
					))}
				</CheckboxOptionList>

				<output
					class="visually-hidden"
					aria-atomic="true"
				>
					{savedPresetStore.announcement.value && (
						<span key={savedPresetStore.announcement.value.id}>
							{savedPresetStore.announcement.value.message}
						</span>
					)}
				</output>

				<SelectionActions
					allDisabled={
						selectionStore.activeCodePoints.value.size ===
						workspaceStore.fontMeta.value?.codePoints.length
					}
					clearDisabled={selectionStore.activeCodePoints.value.size === 0}
					selectAllAriaLabel="Select all characters"
					clearAriaLabel="Clear character selection"
					onSelectAll={() => {
						isExcludeUnicodeRangeInvalid.value = false
						isIncludeUnicodeRangeInvalid.value = false

						selectionStore.reset(true)
						trackEvent('selection-reset', { mode: 'all' })
					}}
					onClear={() => {
						isExcludeUnicodeRangeInvalid.value = false
						isIncludeUnicodeRangeInvalid.value = false

						selectionStore.reset()
						trackEvent('selection-reset', { mode: 'clear' })
					}}
				/>
			</fieldset>

			<LanguagesFilter groups={workspaceStore.fontData.value.scriptGroups} />

			<div class={s.unicodes}>
				<UnicodeRangeInput
					label="Include unicodes"
					isInvalid={isIncludeUnicodeRangeInvalid}
					mode="include"
					value={selectionStore.includeUnicodeRange}
					onChange={selectionStore.setIncludeUnicodeRange}
				/>

				<UnicodeRangeInput
					description="Remove characters already covered by another font file."
					id={EXCLUDE_UNICODES_INPUT_ID}
					label="Exclude unicodes"
					isInvalid={isExcludeUnicodeRangeInvalid}
					mode="exclude"
					value={selectionStore.excludeUnicodeRange}
					onChange={selectionStore.setExcludeUnicodeRange}
				/>
			</div>
		</search>
	)
}
