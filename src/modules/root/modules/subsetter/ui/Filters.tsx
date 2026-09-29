import { useSignal, type ReadonlySignal, type Signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { Textarea } from '@/common/ui/Textarea'
import { savedPresetStore } from '@/modules/root/model/saved-presets'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { isValidUnicodeRange, parseUnicodeRange } from '../../../lib/unicode-range'
import { EXCLUDE_UNICODES_INPUT_ID } from '../lib/exclude-unicodes'
import { useFilterSelectionDrag } from '../lib/useFilterSelectionDrag'
import s from './Filters.module.css'
import { LanguagesFilter } from './LanguagesFilter'
import { CorpusPresetItem } from './presets/CorpusPresetItem'
import { CustomPresetItem } from './presets/CustomPresetItem'

export { EXCLUDE_UNICODES_INPUT_ID } from '../lib/exclude-unicodes'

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
	const descriptionId = description
		? `${label.toLowerCase().replaceAll(' ', '-')}-description`
		: undefined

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
		<fieldset class={s.fieldset}>
			<legend class={merge(s.legend, 'has-compensator')}>{label}</legend>

			{description && (
				<span
					id={descriptionId}
					class="visually-hidden"
				>
					{description}
				</span>
			)}

			<Textarea
				id={id}
				class="mt-1g"
				placeholder="U+410-451, abc"
				title={description}
				aria-describedby={descriptionId}
				value={value}
				aria-invalid={isInvalid.value || undefined}
				onInput={onInput}
				onBlur={onBlur}
				onKeyDown={(e) => {
					if (e.key === 'Enter') e.preventDefault()
				}}
			/>
		</fieldset>
	)
}

export function Filters() {
	const { onPointerDown } = useFilterSelectionDrag()
	const isExcludeUnicodeRangeInvalid = useSignal(false)
	const isIncludeUnicodeRangeInvalid = useSignal(false)

	const rootRef = useRef<HTMLElement>(null)

	useEffect(function connectSavedPresets() {
		savedPresetStore.load()
		return savedPresetStore.subscribe()
	}, [])

	if (!workspaceStore.fontData.value) return null

	return (
		<search
			class={s.root}
			aria-labelledby="character-controls"
			ref={rootRef}
			onPointerDown={onPointerDown}
		>
			<h2
				id="character-controls"
				class="visually-hidden"
			>
				Character controls
			</h2>

			<fieldset class={s.fieldset}>
				<legend class="visually-hidden">Presets</legend>
				<div class={s['preset-header']}>
					<span
						class={merge(s.legend, 'has-compensator')}
						aria-hidden="true"
					>
						Presets
					</span>

					{selectionStore.activeCodePoints.value.size > 0 && (
						<Button
							class={s['add-preset']}
							data-add-preset=""
							modifier="inline"
							aria-label="Save current selection as preset"
							onClick={savedPresetStore.saveCurrentSelection}
						>
							<span aria-hidden="true">+</span>
						</Button>
					)}
				</div>

				<div class={s.presets}>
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
				</div>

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
			</fieldset>

			<fieldset class={merge(s.fieldset, 'mbs-0.5g')}>
				<legend class={merge(s.legend, 'has-compensator')}>Selection</legend>

				<div class="flex mt-1g gap-0.25g">
					<Button
						class="flex-1 flex-auto"
						color="secondary"
						disabled={
							selectionStore.activeCodePoints.value.size ===
							workspaceStore.fontMeta.value?.codePoints.length
						}
						onClick={() => {
							isExcludeUnicodeRangeInvalid.value = false
							isIncludeUnicodeRangeInvalid.value = false

							selectionStore.reset(true)
							trackEvent('selection-reset', { mode: 'all' })
						}}
					>
						Select all
					</Button>
					<Button
						class="flex-1 flex-auto"
						color="secondary"
						disabled={selectionStore.activeCodePoints.value.size === 0}
						onClick={() => {
							isExcludeUnicodeRangeInvalid.value = false
							isIncludeUnicodeRangeInvalid.value = false

							selectionStore.reset()
							trackEvent('selection-reset', { mode: 'clear' })
						}}
					>
						Clear
					</Button>
				</div>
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
