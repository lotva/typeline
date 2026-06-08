import { useComputed } from '@preact/signals'

import { merge } from '@/common/lib/merge'
import { useDelayedValue } from '@/common/lib/useDelayedValue'
import { Button } from '@/common/ui/Button'
import { Crossfade } from '@/common/ui/Crossfade'
import { generatorStore, workspaceStore } from '@/modules/root/model/workspace'

import s from './FloatingAction.module.css'

export function FloatingAction({ class: className }: { class?: string }) {
	const isGeneratingDelayed = useDelayedValue(generatorStore.isGenerating, {
		delayMs: 300,
		minHoldMs: 500,
	})

	const sizeKb = useComputed(() => (generatorStore.resultSize.value / 1024).toFixed(2))
	const sizeParts = useComputed(() => sizeKb.value.split('.'))

	const savingsPercent = useComputed(() => {
		const source = generatorStore.sourceSize.value
		const result = generatorStore.resultSize.value

		if (!source || !result) return 0

		return Math.round((1 - result / source) * 100)
	})

	if (!generatorStore.result.value) {
		return null
	}

	return (
		<div class={merge(s['motion-host'], className)}>
			<Button
				withIcon
				onClick={workspaceStore.download}
				aria-busy={generatorStore.isGenerating.value}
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
