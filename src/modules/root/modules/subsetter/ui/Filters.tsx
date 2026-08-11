import { useComputed, useSignal, type Signal } from '@preact/signals'
import { useCallback, useEffect, useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { Checkbox } from '@/common/ui/Checkbox'
import { Input } from '@/common/ui/Input'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { isValidUnicodeRange } from '../../../lib/unicode-range'
import { useFilterSelectionDrag } from '../lib/useFilterSelectionDrag'
import s from './Filters.module.css'
import { LanguagesFilter } from './LanguagesFilter'

function PresetItem({
	presetId,
	label,
	description,
}: {
	presetId: string
	label: string
	description: string | null
}) {
	const onChange = useCallback(() => selectionStore.togglePreset(presetId), [presetId])
	const isActive = useComputed(() => selectionStore.activePresets.value.has(presetId))

	return (
		<label
			class={s.label}
			data-drag-key={presetId}
			data-drag-type="preset"
			title={description ?? undefined}
		>
			<Checkbox
				class={s.checkbox}
				checked={isActive}
				onChange={onChange}
			/>
			<span>{label}</span>
		</label>
	)
}

function UnicodeRangeInput({ isInvalid }: { isInvalid: Signal<boolean> }) {
	const onInput = (e: Event) => {
		if (!(e.target instanceof HTMLInputElement)) return
		isInvalid.value = false
		selectionStore.setUnicodeRange(e.target.value)
	}

	const onBlur = (e: FocusEvent) => {
		if (!(e.target instanceof HTMLInputElement)) return
		isInvalid.value = !isValidUnicodeRange(e.target.value)
	}

	return (
		<fieldset class={s.fieldset}>
			<legend class={merge(s.legend, 'has-compensator')}>Unicodes</legend>

			<Input
				class="mt-1g"
				placeholder="U+410-451, abc"
				value={selectionStore.unicodeRange}
				aria-invalid={isInvalid.value || undefined}
				onInput={onInput}
				onBlur={onBlur}
			/>
		</fieldset>
	)
}

export function Filters() {
	const { onPointerDown } = useFilterSelectionDrag()
	const isUnicodeRangeInvalid = useSignal(false)

	const rootRef = useRef<HTMLElement>(null)

	useEffect(function syncScrollEdges() {
		const element = rootRef.current
		if (!element) return

		const update = () => {
			element.dataset.scrollTop = String(element.scrollTop <= 1)
			element.dataset.scrollBottom = String(
				element.scrollTop + element.clientHeight >= element.scrollHeight - 1,
			)
		}

		update()

		element.addEventListener('scroll', update, { passive: true })
		return () => element.removeEventListener('scroll', update)
	}, [])

	if (!workspaceStore.fontData.value) return null

	return (
		<search
			class={s.root}
			aria-labelledby="subset-controls"
			ref={rootRef}
			onPointerDown={onPointerDown}
		>
			<h2
				id="subset-controls"
				class="visually-hidden"
			>
				Subset controls
			</h2>

			<fieldset class={s.fieldset}>
				<legend class={merge(s.legend, 'has-compensator')}>Presets</legend>

				<div class={s.presets}>
					{workspaceStore.fontData.value.presets.map((preset) => (
						<PresetItem
							key={preset.id}
							presetId={preset.id}
							label={preset.label}
							description={preset.description}
						/>
					))}
				</div>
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
							isUnicodeRangeInvalid.value = false
							selectionStore.reset(true)
						}}
					>
						Select all
					</Button>
					<Button
						class="flex-1 flex-auto"
						color="secondary"
						disabled={selectionStore.activeCodePoints.value.size === 0}
						onClick={() => {
							isUnicodeRangeInvalid.value = false
							selectionStore.reset()
						}}
					>
						Clear
					</Button>
				</div>
			</fieldset>

			<UnicodeRangeInput isInvalid={isUnicodeRangeInvalid} />

			<LanguagesFilter groups={workspaceStore.fontData.value.scriptGroups} />
		</search>
	)
}
