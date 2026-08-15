import { useSignal, type Signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { Input } from '@/common/ui/Input'
import { savedPresetStore } from '@/modules/root/model/saved-presets'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { isValidUnicodeRange } from '../../../lib/unicode-range'
import { useFilterSelectionDrag } from '../lib/useFilterSelectionDrag'
import s from './Filters.module.css'
import { LanguagesFilter } from './LanguagesFilter'
import { CorpusPresetItem } from './presets/CorpusPresetItem'
import { CustomPresetItem } from './presets/CustomPresetItem'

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

	useEffect(function connectSavedPresets() {
		savedPresetStore.load()
		return savedPresetStore.subscribe()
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
