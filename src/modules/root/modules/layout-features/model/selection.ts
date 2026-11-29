import { computed, createModel, signal, type ReadonlySignal } from '@preact/signals'

import type { StorageCodec } from '@/common/lib/storage-codec'
import type { FontMeta } from '@/modules/engine'

import { isStringArray } from '@/common/lib/guards'
import { toggleSet } from '@/common/lib/toggle-set'

export const disabledTagsCodec: StorageCodec<ReadonlySet<string>> = {
	decode: (value) => (isStringArray(value) ? new Set(value) : null),
	encode: (value) => [...value],
}

export interface LayoutFeaturesStore {
	disabledTags: ReadonlySignal<ReadonlySet<string>>

	selected: ReadonlySignal<ReadonlySet<string>>
	dropFeatures: ReadonlySignal<string[]>

	applyDisabledTags(tags: ReadonlySet<string>): void
	toggle(tag: string): void
	selectAll(): void
	clear(): void
}

export const LayoutFeaturesModel = createModel<
	LayoutFeaturesStore,
	[ReadonlySignal<FontMeta | null>]
>((fontMeta) => {
	const disabledTags = signal<ReadonlySet<string>>(new Set())

	const selected = computed(
		() =>
			new Set(
				(fontMeta.value?.layoutFeatures ?? [])
					.filter(
						(feature) => feature.defaultState === 'fixed' || !disabledTags.value.has(feature.tag),
					)
					.map((feature) => feature.tag),
			),
	)

	const dropFeatures = computed(() => {
		const features = fontMeta.value?.layoutFeatures ?? []

		return features
			.filter((feature) => feature.defaultState !== 'fixed' && !selected.value.has(feature.tag))
			.map((feature) => feature.tag)
	})

	return {
		applyDisabledTags(tags) {
			disabledTags.value = new Set(tags)
		},
		clear() {
			const tags = new Set(disabledTags.value)

			for (const feature of fontMeta.value?.layoutFeatures ?? []) {
				if (feature.defaultState !== 'fixed') tags.add(feature.tag)
			}

			disabledTags.value = tags
		},
		disabledTags,
		dropFeatures,
		selectAll() {
			const tags = new Set(fontMeta.value?.layoutFeatures.map((feature) => feature.tag))
			const disabled = new Set(disabledTags.value)

			for (const tag of tags) disabled.delete(tag)

			disabledTags.value = disabled
		},
		selected,

		toggle(tag) {
			const feature = fontMeta.value?.layoutFeatures.find((item) => item.tag === tag)

			if (!feature || feature.defaultState === 'fixed') return

			disabledTags.value = toggleSet(disabledTags.value, tag)
		},
	}
})
