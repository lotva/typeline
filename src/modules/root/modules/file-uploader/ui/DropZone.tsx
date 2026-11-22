import { merge } from '@/common/lib/merge'
import { useDelayedValue } from '@/common/lib/useDelayedValue'
import { Button } from '@/common/ui/Button'
import { workspaceStore } from '@/modules/root/model/workspace'

import type { DragAndDropController } from '../lib/useDragAndDrop'

import { useFilePicker } from '../lib/useFilePicker'
import s from './DropZone.module.css'
import { FontFileInput } from './FontFileInput'
import { SystemFontPicker } from './SystemFontPicker'

interface Props {
	class?: string
	dragAndDrop: DragAndDropController
}

export function DropZone({ class: className, dragAndDrop }: Props) {
	const filePicker = useFilePicker()
	const { zoneDragOver, zoneHandlers } = dragAndDrop

	const isAnalyzingDelayed = useDelayedValue(workspaceStore.isAnalyzing, {
		delayMs: 0,
		minHoldMs: 800,
	})

	const hasFailure = workspaceStore.failure.value !== null
	const isLoadingVisible = isAnalyzingDelayed.value && !hasFailure
	const isAnalyzingActive =
		!hasFailure && (workspaceStore.isAnalyzing.value || isAnalyzingDelayed.value)

	return (
		<div class="grid">
			<div
				class={merge(
					s['drop-zone'],
					className,
					'clickable-area',
					zoneDragOver.value && s['_is-drag-over'],
					isAnalyzingActive && s['_is-analyzing'],
				)}
				onClick={(e) => {
					e.stopPropagation()
					filePicker.chooseFile()
				}}
				{...zoneHandlers}
			>
				<span class={merge(s.text, s._drop, 'me-0.75g')}>Drop or</span>

				<Button
					class={merge(s.button, 'clickable-area-trigger')}
					onClick={(e) => {
						e.stopPropagation()
						filePicker.chooseFile()
					}}
					withIcon
				>
					+ Choose a file
				</Button>

				<SystemFontPicker
					class="z-1 cursor-default"
					onClick={(e) => e.stopPropagation()}
					onMouseDown={(e) => e.stopPropagation()}
				/>

				<FontFileInput filePicker={filePicker} />

				<span
					class={merge(s.spinner, isLoadingVisible && s['_is-visible'])}
					aria-hidden="true"
				>
					*
				</span>

				<span
					class="visually-hidden"
					aria-live="polite"
					aria-atomic="true"
				>
					{isLoadingVisible ? 'Analyzing...' : ''}
				</span>
			</div>

			<small class={merge(s.hint, 'clickable-area')}>
				Or try with{' '}
				<button
					class={merge(s.action, 'link', 'clickable-area-trigger')}
					onClick={() => workspaceStore.loadExampleFont()}
				>
					Martian Mono
				</button>{' '}
				example
			</small>
		</div>
	)
}
