import { useComputed, type ReadonlySignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import { Button } from '@/common/ui/Button'
import { Crossfade } from '@/common/ui/Crossfade'
import { formatFilesize } from '@/modules/root/lib/format'
import { generatorStore, selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import s from './Footer.module.css'

export function DownloadAction({
	isGeneratingDelayed,
}: {
	isGeneratingDelayed: ReadonlySignal<boolean>
}) {
	const buttonRef = useRef<HTMLButtonElement>(null)
	const ariaDisabled = useComputed(
		() => !generatorStore.result.value || generatorStore.isGenerating.value,
	)
	const lastBuiltSize = useRef<number | null>(null)
	const isSelectionEmpty = selectionStore.activeCodePoints.value.size === 0

	if (isSelectionEmpty) {
		lastBuiltSize.current = null
	} else if (!isGeneratingDelayed.value && generatorStore.result.value) {
		lastBuiltSize.current = generatorStore.resultSize.value
	}

	const fileSize = formatFilesize(lastBuiltSize.current ?? generatorStore.sourceSize.value)

	useEffect(function handleKeyboardShortcut() {
		const handler = (e: KeyboardEvent) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
				e.preventDefault()
				if (ariaDisabled.value || !buttonRef.current) return

				if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
					buttonRef.current.animate([{ translate: '0 1px' }, { translate: '0 0' }], {
						duration: 150,
						easing: 'ease-out',
					})
				}
				buttonRef.current.click()
			}
		}

		window.addEventListener('keydown', handler)
		return () => window.removeEventListener('keydown', handler)
	}, [])

	const isMac = useComputed(
		() =>
			(navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
				?.platform === 'macOS' || /mac/i.test(navigator.platform),
	)

	const shortcut = useComputed(() => (isMac.value ? '⌘ Enter' : 'Ctrl Enter'))

	return (
		<Button
			ref={buttonRef}
			class={s.action}
			onClick={() => {
				if (!ariaDisabled.value) workspaceStore.download()
			}}
			disabled={!generatorStore.result.value}
			aria-busy={generatorStore.isGenerating.value || isGeneratingDelayed.value}
			aria-disabled={ariaDisabled}
			withIcon
			aria-keyshortcuts="Control+Enter Meta+Enter"
			title={shortcut}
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
			{generatorStore.sourceSize.value > 0 && (
				<span class={s['action-size']}>
					{' · '}
					<Crossfade contentKey={`${fileSize.value} ${fileSize.unit}`}>
						{fileSize.value} {fileSize.unit}
					</Crossfade>
				</span>
			)}
		</Button>
	)
}
