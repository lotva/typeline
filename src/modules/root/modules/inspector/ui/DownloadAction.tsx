import { useComputed, type ReadonlySignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'

import { Button } from '@/common/ui/Button'
import { Crossfade } from '@/common/ui/Crossfade'
import { generatorStore, workspaceStore } from '@/modules/root/model/workspace'

import s from './Footer.module.css'

export function DownloadAction({
	isGeneratingDelayed,
}: {
	isGeneratingDelayed: ReadonlySignal<boolean>
}) {
	const disabled = useComputed(() => !generatorStore.result.value || isGeneratingDelayed.value)

	useEffect(function handleKeyboardShortcut() {
		const handler = (e: KeyboardEvent) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				e.preventDefault()
				if (!disabled.value) workspaceStore.download()
			}
		}
		window.addEventListener('keydown', handler)
		return () => window.removeEventListener('keydown', handler)
	}, [])

	return (
		<Button
			class={s.action}
			onClick={() => workspaceStore.download()}
			disabled={!generatorStore.result.value}
			aria-busy={isGeneratingDelayed.value}
			aria-disabled={disabled.value}
			withIcon
			aria-keyshortcuts="Control+Enter"
			title="Ctrl+Enter"
		>
			<Crossfade contentKey={isGeneratingDelayed.value}>
				{isGeneratingDelayed.value ? (
					<span>
						<span class="animate-spin inline-block h-0.85ex">*</span> Building
					</span>
				) : (
					<span>
						<span aria-hidden="true">↓</span> Download
					</span>
				)}
			</Crossfade>
		</Button>
	)
}
