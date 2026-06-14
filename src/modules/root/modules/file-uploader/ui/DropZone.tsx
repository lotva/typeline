import { useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { useDelayedValue } from '@/common/lib/useDelayedValue'
import { Button } from '@/common/ui/Button'
import { workspaceStore } from '@/modules/root/model/workspace'

import { useDragAndDrop } from '../lib/useDragAndDrop'
import s from './DropZone.module.css'
import { SystemFontPicker } from './SystemFontPicker'

export function DropZone({ class: className }: { class?: string }) {
	const fileInputRef = useRef<HTMLInputElement>(null)
	const { globalDragOver, zoneDragOver, zoneHandlers } = useDragAndDrop(workspaceStore.processFile)

	const isAnalyzingDelayed = useDelayedValue(workspaceStore.isAnalyzing, {
		delayMs: 0,
		minHoldMs: 500,
	})

	return (
		<div class="grid">
			<div
				class={merge(
					s['drop-zone'],
					className,
					'clickable-area',
					zoneDragOver.value && s['_drag-over'],
					(workspaceStore.isAnalyzing.value || isAnalyzingDelayed.value) && s._analyzing,
				)}
				onClick={(e) => {
					e.stopPropagation()
					fileInputRef.current?.click()
				}}
				{...zoneHandlers}
			>
				<span class={merge(s.text, s._drop, 'me-0.75g')}>Drop or</span>

				<Button
					class={merge(s.button, 'clickable-area-trigger')}
					onClick={(e) => {
						e.stopPropagation()
						fileInputRef.current?.click()
					}}
					withIcon
				>
					+ Select a file
				</Button>

				<SystemFontPicker
					class="z-1 cursor-default"
					onClick={(e) => e.stopPropagation()}
					onMouseDown={(e) => e.stopPropagation()}
				/>

				<input
					ref={fileInputRef}
					type="file"
					class="hidden"
					onChange={workspaceStore.handleFileChange}
					accept=".ttf,.otf,.woff2"
				/>

				<div class={merge(s.overlay, globalDragOver.value && s._visible)} />

				{isAnalyzingDelayed.value && (
					<span class="animate-spin h-0.85ex absolute top-1.5g right-1.5g">
						<span aria-hidden="true">*</span>
					</span>
				)}

				<span
					class="visually-hidden"
					aria-live="polite"
					aria-atomic="true"
				>
					{isAnalyzingDelayed.value ? 'Analyzing...' : ''}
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
