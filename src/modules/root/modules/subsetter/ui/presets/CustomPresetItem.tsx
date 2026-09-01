import { useComputed } from '@preact/signals'

import { trackEvent } from '@/common/lib/analytics'
import { Button } from '@/common/ui/Button'
import { savedPresetStore, type SavedPreset } from '@/modules/root/model/saved-presets'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import s from './CustomPresetItem.module.css'
import { PresetItem } from './PresetItem'

export function CustomPresetItem({ preset }: { preset: SavedPreset }) {
	const applicableCodePoints = useComputed(() => {
		const fontCodePoints = new Set(workspaceStore.fontMeta.value?.codePoints)

		return new Set([...preset.codePoints].filter((codePoint) => fontCodePoints.has(codePoint)))
	})

	const isActive = useComputed(() => {
		const codePoints = applicableCodePoints.value
		const activeCodePoints = selectionStore.activeCodePoints.value

		return (
			codePoints.size > 0 && [...codePoints].every((codePoint) => activeCodePoints.has(codePoint))
		)
	})

	const isUnavailable = useComputed(() => applicableCodePoints.value.size === 0)

	const onDelete = (event: MouseEvent) => {
		if (!(event.currentTarget instanceof HTMLButtonElement)) return

		const fieldset = event.currentTarget.closest('fieldset')
		const buttons = Array.from(
			fieldset?.querySelectorAll<HTMLButtonElement>('[data-delete-preset]') ?? [],
		)
		const index = buttons.indexOf(event.currentTarget)
		const focusTarget =
			buttons[index + 1] ??
			buttons[index - 1] ??
			fieldset?.querySelector<HTMLButtonElement>('[data-add-preset]')

		savedPresetStore.remove(preset.id)
		requestAnimationFrame(() => focusTarget?.focus())
	}

	return (
		<PresetItem
			class={s.root}
			checked={isActive}
			disabled={isUnavailable.value}
			onChange={() => {
				const selected = !isActive.value
				selectionStore.toggleCodePointsBatch(applicableCodePoints.value, selected)
				trackEvent('custom-preset-toggled', {
					characters: applicableCodePoints.value.size,
					selected,
				})
			}}
			action={
				<Button
					class={s.delete}
					data-delete-preset=""
					modifier="inline"
					aria-label={`Delete ${preset.label} preset`}
					onClick={onDelete}
				>
					<span aria-hidden="true">×</span>
				</Button>
			}
		>
			{preset.label}
		</PresetItem>
	)
}
