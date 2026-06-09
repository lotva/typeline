import { useComputed, useSignal, useSignalEffect } from '@preact/signals'

import { merge } from '@/common/lib/merge'
import { useDelayedValue } from '@/common/lib/useDelayedValue'
import { Button } from '@/common/ui/Button'
import { Crossfade } from '@/common/ui/Crossfade'
import { generatorStore, workspaceStore } from '@/modules/root/model/workspace'

import s from './FloatingAction.module.css'

export function FloatingAction({ class: className }: { class?: string }) {
	const isGeneratingDelayed = useDelayedValue(generatorStore.isGenerating, {
		delayMs: 200,
		minHoldMs: 500,
	})

	const displayResultSize = useSignal(generatorStore.resultSize.value)
	const displaySourceSize = useSignal(generatorStore.sourceSize.value)

	useSignalEffect(() => {
		if (!isGeneratingDelayed.value) {
			displayResultSize.value = generatorStore.resultSize.value
			displaySourceSize.value = generatorStore.sourceSize.value
		}
	})

	const sizeKb = useComputed(() => {
		if (displayResultSize.value) return (displayResultSize.value / 1024).toFixed(2)

		return (displaySourceSize.value / 1024).toFixed(2)
	})

	const sizeParts = useComputed(() => sizeKb.value.split('.'))

	const savingsPercent = useComputed(() => {
		const source = displaySourceSize.value
		const result = displayResultSize.value

		if (!source || !result) return 0

		return Math.round((1 - result / source) * 100)
	})

	if (!generatorStore.result.value && !isGeneratingDelayed.value) {
		return null
	}

	return (
		<div class={merge(s['motion-host'], className)}>
			<Button
				withIcon
				onClick={workspaceStore.download}
				aria-busy={generatorStore.isGenerating.value}
				disabled={isGeneratingDelayed.value}
			>
				<Crossfade contentKey={isGeneratingDelayed.value}>
					{isGeneratingDelayed.value ? (
						<span>
							<span class="animate-spin inline-block h-0.85ex">*</span> Building
						</span>
					) : (
						'↓ Download'
					)}
				</Crossfade>
				<span> · </span>
				<Crossfade contentKey={sizeParts.value[0]}>{sizeParts.value[0]}</Crossfade>.
				<Crossfade contentKey={sizeParts.value[1]}>{sizeParts.value[1]}</Crossfade>
				{' KB, '}−<Crossfade contentKey={savingsPercent.value}>{savingsPercent.value}</Crossfade>%
			</Button>
		</div>
	)
}
