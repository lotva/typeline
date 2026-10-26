import { useComputed } from '@preact/signals'

import { useEngineWarmup } from '../lib/useEngineWarmup'
import { usePreviewFontFace } from '../lib/usePreviewFontFace'
import { useSelectionSessionStorage } from '../lib/useSelectionSessionStorage'
import { workspaceStore } from '../model/workspace'
import { DropOverlay, DropZone, Intro, useDragAndDrop } from '../modules/file-uploader'
import { FontEditor } from './FontEditor'
import s from './RootView.module.css'
import { WorkspaceToasts } from './WorkspaceToasts'

const processDroppedFile = (file: File) => workspaceStore.processFile(file, 'drop')

export function RootView() {
	useEngineWarmup()
	useSelectionSessionStorage()
	usePreviewFontFace()

	const tabAvailability = useComputed(() => {
		const meta = workspaceStore.fontMeta.value
		return {
			hasLayoutFeatures: (meta?.layoutFeatures.length ?? 0) > 0,
			isVariable: meta?.isVariable ?? false,
		}
	})

	const dragAndDrop = useDragAndDrop(processDroppedFile)
	const hasFont = workspaceStore.fontData.value !== null

	return (
		<div class={s.root}>
			<DropOverlay dragAndDrop={dragAndDrop} />
			<WorkspaceToasts />

			{hasFont ? (
				<FontEditor
					dragAndDrop={dragAndDrop}
					tabAvailability={tabAvailability}
				/>
			) : (
				<section class="min-h-100dvh pbs-8g">
					<Intro />
					<DropZone
						class="mt-3g mx-auto"
						dragAndDrop={dragAndDrop}
					/>
				</section>
			)}
		</div>
	)
}
