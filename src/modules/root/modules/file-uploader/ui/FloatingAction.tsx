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

	const size = useComputed(() =>
		((generatorStore.processedFont.value?.byteLength || 0) / 1024).toFixed(1),
	)
	const sizeParts = useComputed(() => size.value.split('.'))

	if (!generatorStore.processedFont.value) {
		return null
	}

	return (
		<Button
			withIcon
			onClick={workspaceStore.download}
			class={merge(s.button, className)}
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
			{' KB'}
		</Button>
	)
}
