import { useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'

import { useDragAndDrop } from '../lib/useDragAndDrop'
import { useEngineWarmup } from '../lib/useEngineWarmup'
import { useProcessor } from '../lib/useProcessor'
import { isLoading } from '../model'
import s from './DropZone.module.css'

export function DropZone({ class: className }: { class?: string }) {
	const fileInputRef = useRef<HTMLInputElement>(null)

	const { processFile, handleDownload, handleFileChange } = useProcessor()

	const { globalDragOver, zoneDragOver, zoneHandlers } = useDragAndDrop(processFile)

	useEngineWarmup()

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
				<p class={s.text}>
					{isLoading.value ? (
						'Analyzing & Subsetting...'
					) : (
						<>
							Drop or{' '}
							<button
								class={merge(s.button, 'clickable-area-trigger')}
								type="button"
								onClick={(event) => {
									event.stopPropagation()
									fileInputRef.current?.click()
								}}
							>
								+ Select a font file
							</button>
						</>
					)}
				</p>

				<input
					ref={fileInputRef}
					type="file"
					class="hidden"
					onChange={handleFileChange}
					accept=".ttf,.otf,.woff2"
				/>

				<div class={merge(s.overlay, globalDragOver.value && s._visible)} />
			</div>

			<small class={merge(s.hint, 'clickable-area')}>
				Or try with{' '}
				<button
					class={merge(s.action, 'link', 'clickable-area-trigger')}
					onClick={() => {
						fileInputRef.current?.click()
					}}
				>
					Inter
				</button>{' '}
				example
			</small>
		</div>
	)
}
