import { useRef } from 'preact/hooks'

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

	const frozenResultSize = useRef(generatorStore.resultSize.value)
	const frozenSourceSize = useRef(generatorStore.sourceSize.value)

	const currentResult = generatorStore.resultSize.value
	const currentSource = generatorStore.sourceSize.value

	if (!isGeneratingDelayed.value) {
		frozenResultSize.current = currentResult
		frozenSourceSize.current = currentSource
	}

	const sizeKb = frozenResultSize.current
		? (frozenResultSize.current / 1024).toFixed(2)
		: (frozenSourceSize.current / 1024).toFixed(2)

	const sizeParts = sizeKb.split('.')

	const savingsPercent = (() => {
		const source = frozenSourceSize.current
		const result = frozenResultSize.current

		if (!source || !result) return '0'

		const diff = 1 - result / source
		const percent = Math.round(diff * 100)

		const cappedPercent = Math.min(percent, 99)

		if (cappedPercent < 0) {
			return `+${Math.abs(cappedPercent)}`
		}

		return String(cappedPercent)
	})()

	if (!generatorStore.result.value && !isGeneratingDelayed.value) {
		return null
	}

	return (
		<div class={merge(s['motion-host'], className)}>
			<Button
				withIcon
				onClick={workspaceStore.download}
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
				<Crossfade contentKey={sizeParts[0]}>{sizeParts[0]}</Crossfade>.
				<Crossfade contentKey={sizeParts[1]}>{sizeParts[1]}</Crossfade>
				{' KB, '}−<Crossfade contentKey={savingsPercent}>{savingsPercent}</Crossfade>%
			</Button>
		</div>
	)
}
