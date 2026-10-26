import { useComputed } from '@preact/signals'

import { sortLayoutFeatures } from '@/modules/engine'
import { workspaceStore } from '@/modules/root/model/workspace'
import { EditorWorkspace } from '@/modules/root/ui/EditorWorkspace'

import { FeatureCard } from './FeatureCard'
import { FeaturesSelection } from './FeaturesSelection'
import s from './LayoutFeaturesView.module.css'

export function LayoutFeaturesView() {
	const features = useComputed(() =>
		sortLayoutFeatures(workspaceStore.fontMeta.value?.layoutFeatures ?? []),
	)
	const featureList = features.value

	return (
		<EditorWorkspace>
			<EditorWorkspace.Sidebar>
				<FeaturesSelection />
			</EditorWorkspace.Sidebar>
			<EditorWorkspace.Content>
				{featureList.length > 0 ? (
					<div class={s.cards}>
						{featureList.map((feature) => (
							<FeatureCard
								key={feature.tag}
								feature={feature}
							/>
						))}
					</div>
				) : (
					<p class={s.empty}>This font has no layout features.</p>
				)}
			</EditorWorkspace.Content>
		</EditorWorkspace>
	)
}
