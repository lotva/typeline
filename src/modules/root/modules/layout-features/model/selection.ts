import { computed, createModel, signal, type ReadonlySignal } from '@preact/signals'

import type { FontMeta, LayoutFeature } from '@/modules/engine'

export interface LayoutFeaturesStore {
	selected: ReadonlySignal<ReadonlySet<string>>
	dropFeatures: ReadonlySignal<string[]>

	toggle(tag: string): void
	selectAll(): void
	clear(): void
	reset(features: LayoutFeature[]): void
}

export const LayoutFeaturesModel = createModel<
	LayoutFeaturesStore,
	[ReadonlySignal<FontMeta | null>]
>((fontMeta) => {
	const selected = signal<Set<string>>(new Set())

	const dropFeatures = computed(() => {
		const features = fontMeta.value?.layoutFeatures ?? []
		return features
			.filter((feature) => feature.defaultState !== 'fixed' && !selected.value.has(feature.tag))
			.map((feature) => feature.tag)
	})

	return {
		dropFeatures,
		selected,

		toggle(tag) {
			const feature = fontMeta.value?.layoutFeatures.find((item) => item.tag === tag)
			if (!feature || feature.defaultState === 'fixed') return

			const next = new Set(selected.value)
			if (next.has(tag)) next.delete(tag)
			else next.add(tag)
			selected.value = next
		},

		selectAll() {
			selected.value = new Set(fontMeta.value?.layoutFeatures.map((feature) => feature.tag))
		},

		clear() {
			selected.value = new Set(
				fontMeta.value?.layoutFeatures
					.filter((feature) => feature.defaultState === 'fixed')
					.map((feature) => feature.tag),
			)
		},

		reset(features) {
			selected.value = new Set(features.map((feature) => feature.tag))
		},
	}
})
