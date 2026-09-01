import { useComputed } from '@preact/signals'
import { useCallback } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'
import { selectionStore } from '@/modules/root/model/workspace'

import { PresetItem } from './PresetItem'

export function CorpusPresetItem({
	presetId,
	label,
	description,
}: {
	presetId: string
	label: string
	description: string | null
}) {
	const onChange = useCallback(() => {
		const selected = !selectionStore.activePresets.value.has(presetId)
		selectionStore.togglePreset(presetId)
		trackEvent('preset-toggled', { preset: presetId, selected })
	}, [presetId])
	const isActive = useComputed(() => selectionStore.activePresets.value.has(presetId))

	return (
		<PresetItem
			checked={isActive}
			onChange={onChange}
			presetId={presetId}
			title={description ?? undefined}
		>
			{label}
		</PresetItem>
	)
}
