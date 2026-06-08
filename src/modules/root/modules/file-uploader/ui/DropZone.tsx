import { useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { useDelayedValue } from '@/common/lib/useDelayedValue'
import { Button } from '@/common/ui/Button'
import { workspaceStore } from '@/modules/root/model/workspace'

import { useDragAndDrop } from '../lib/useDragAndDrop'
import s from './DropZone.module.css'

export function DropZone({ class: className }: { class?: string }) {
	const fileInputRef = useRef<HTMLInputElement>(null)
	const { globalDragOver, zoneDragOver, zoneHandlers } = useDragAndDrop(workspaceStore.processFile)

	const isAnalyzingDelayed = useDelayedValue(workspaceStore.isAnalyzing, {
		delayMs: 200,
		minHoldMs: 300,
	})

	return (
		<div class="grid">
			<div
				class={merge(
					s['drop-zone'],
					className,
					'clickable-area',
					zoneDragOver.value && s['_drag-over'],
				)}
				onClick={() => fileInputRef.current?.click()}
				{...zoneHandlers}
			>
				{isAnalyzingDelayed.value ? (
					<p class={s.text}>Analyzing font...</p>
				) : (
					<div
						class="flex"
						role="group"
					>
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

						<select
							onClick={(e) => e.stopPropagation()}
							class="z-3"
						>
							<option>Browse system fonts</option>
						</select>
					</div>
				)}
				<input
					ref={fileInputRef}
					type="file"
					class="hidden"
					onChange={workspaceStore.handleFileChange}
					accept=".ttf,.otf,.woff2"
				/>
				<div class={merge(s.overlay, globalDragOver.value && s._visible)} />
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
