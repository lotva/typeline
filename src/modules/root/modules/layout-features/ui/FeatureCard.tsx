import { useComputed } from '@preact/signals'

import type { LayoutFeature } from '@/modules/engine'

import { merge } from '@/common/lib/merge'
import { Checkbox } from '@/common/ui/Checkbox'
import { Specimen } from '@/common/ui/Specimen'
import { previewFontFamily } from '@/modules/root/lib/usePreviewFontFace'
import { workspaceStore } from '@/modules/root/model/workspace'

import s from './FeatureCard.module.css'

function previewFeatureSetting(feature: LayoutFeature, selected: boolean) {
	if (feature.defaultState === 'fixed' || selected === (feature.defaultState === 'on')) return

	return `"${feature.tag}"${selected ? '' : ' 0'}`
}

export function FeatureCard({ feature }: { feature: LayoutFeature }) {
	const selected = workspaceStore.layoutFeatures.selected
	const checked = useComputed(
		() => feature.defaultState === 'fixed' || selected.value.has(feature.tag),
	)
	const previewSetting = useComputed(() =>
		feature.defaultState === 'fixed'
			? undefined
			: previewFeatureSetting(feature, selected.value.has(feature.tag)),
	)
	const isLocked = feature.defaultState === 'fixed'
	const title = isLocked
		? 'This feature is required in at least one script or language system.'
		: undefined
	const exampleCount = feature.context?.writingMode ? 4 : 32
	const example = feature.examples.slice(0, exampleCount).join('  ')
	const showPreview = feature.tag !== 'kern'

	return (
		<article class={merge(s.card, !isLocked && 'clickable-area')}>
			<header class={s.heading}>
				<div class={s.identity}>
					<Checkbox
						class={s.checkbox}
						checked={checked}
						disabled={isLocked}
						id={`layout-feature-${feature.tag}`}
						onChange={() => workspaceStore.layoutFeatures.toggle(feature.tag)}
					/>
					<h2 class={s.name}>
						<label
							class={merge(s.label, !isLocked && 'clickable-area-trigger')}
							htmlFor={`layout-feature-${feature.tag}`}
							title={title}
						>
							<span>{feature.name} </span>
							<code class={s.tag}>{feature.tag}</code>
						</label>
					</h2>
				</div>
				<div class={s.metadata}>
					{feature.context && <span>{feature.context.label}</span>}
					<span class={s['default-state']}>
						{isLocked
							? 'Required'
							: feature.defaultState === 'off'
								? 'Off by default'
								: 'On by default'}
					</span>
				</div>
			</header>

			{showPreview &&
				(example ? (
					<Specimen
						class={s.specimen}
						fontFamily={previewFontFamily}
						fontFeatureSettings={previewSetting}
						lang={feature.lang}
						writingMode={feature.context?.writingMode}
						text={example}
					/>
				) : (
					<p class={s['no-example']}>
						No directly mapped glyph examples were found for this feature.
					</p>
				))}
		</article>
	)
}
