import { useComputed } from '@preact/signals'

import { trackEvent } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'
import { CheckboxOption } from '@/common/ui/CheckboxOption'
import { CheckboxOptionList } from '@/common/ui/CheckboxOptionList'
import { sortLayoutFeatures, type LayoutFeature } from '@/modules/engine'
import { workspaceStore } from '@/modules/root/model/workspace'
import { SelectionActions } from '@/modules/root/ui/SelectionActions'
import workspaceCard from '@/modules/root/ui/WorkspaceCard.module.css'

import s from './FeaturesSelection.module.css'

function FeatureOption({ feature }: { feature: LayoutFeature }) {
	const checked = useComputed(
		() =>
			feature.defaultState === 'fixed' ||
			workspaceStore.layoutFeatures.selected.value.has(feature.tag),
	)

	return (
		<CheckboxOption
			checked={checked}
			disabled={feature.defaultState === 'fixed'}
			aria-label={`${feature.name} (${feature.tag})`}
			title={
				feature.defaultState === 'fixed'
					? 'This feature is required in at least one script or language system.'
					: undefined
			}
			onChange={() => {
				const selected = !workspaceStore.layoutFeatures.selected.value.has(feature.tag)
				workspaceStore.layoutFeatures.toggle(feature.tag)
				trackEvent('layout-feature-toggled', {
					selected,
					selectedFeatures: workspaceStore.layoutFeatures.selected.value.size,
				})
			}}
		>
			<code>{feature.tag}</code>
		</CheckboxOption>
	)
}

export function FeaturesSelection() {
	const features = useComputed(() =>
		sortLayoutFeatures(workspaceStore.fontMeta.value?.layoutFeatures ?? []),
	)
	const featureList = features.value
	const columns = featureList.length >= 6 ? 3 : 1
	const selected = workspaceStore.layoutFeatures.selected
	const allDisabled = useComputed(() => selected.value.size === featureList.length)
	const clearDisabled = useComputed(
		() =>
			!featureList.some(
				(feature) => feature.defaultState !== 'fixed' && selected.value.has(feature.tag),
			),
	)

	return (
		<div class={s.sidebar}>
			<fieldset class={merge(s.section, workspaceCard.card)}>
				<legend class={merge('has-compensator', workspaceCard.legend)}>Features</legend>

				<CheckboxOptionList
					class={s.features}
					columns={columns}
					style={columns === 3 ? { '--rows': Math.ceil(featureList.length / columns) } : undefined}
				>
					{featureList.map((feature) => (
						<FeatureOption
							key={feature.tag}
							feature={feature}
						/>
					))}
				</CheckboxOptionList>

				<SelectionActions
					allDisabled={allDisabled}
					class={s.actions}
					clearDisabled={clearDisabled}
					selectAllAriaLabel="Select all layout features"
					clearAriaLabel="Clear selected layout features"
					onSelectAll={() => {
						workspaceStore.layoutFeatures.selectAll()
						trackEvent('layout-features-reset', {
							mode: 'all',
							selectedFeatures: workspaceStore.layoutFeatures.selected.value.size,
						})
					}}
					onClear={() => {
						workspaceStore.layoutFeatures.clear()
						trackEvent('layout-features-reset', {
							mode: 'clear',
							selectedFeatures: workspaceStore.layoutFeatures.selected.value.size,
						})
					}}
				/>
			</fieldset>
		</div>
	)
}
