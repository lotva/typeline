import { useComputed } from '@preact/signals'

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
	const onChange = () => {
		const selected = !selectionStore.activePresets.value.has(presetId)
		selectionStore.togglePreset(presetId)
		trackEvent('preset-toggled', { preset: presetId, selected })
	}
	const isActive = useComputed(() => selectionStore.activePresets.value.has(presetId))

	return (
		<PresetItem
			checked={isActive}
			onChange={onChange}
			title={description ?? undefined}
		>
			{label}
		</PresetItem>
	)
}
