import { merge } from '@/common/lib/merge'

import { useEngineWarmup } from '../lib/useEngineWarmup'
import { workspaceStore } from '../model/workspace'
import { DropOverlay, DropZone, FilePicker, Intro, useDragAndDrop } from '../modules/file-uploader'
import { Footer, Header } from '../modules/inspector'
import { GlyphGrid } from '../modules/subsetter'
import { Filters } from '../modules/subsetter/ui/Filters'
import s from './RootView.module.css'

export function RootView() {
	useEngineWarmup()

	const dragAndDrop = useDragAndDrop(workspaceStore.processFile)

	return (
		<div class={s.root}>
			<DropOverlay dragAndDrop={dragAndDrop} />

			{workspaceStore.fontData.value ? (
				<section class={s.content}>
					<Header leading={<FilePicker dragAndDrop={dragAndDrop} />} />

					<div
						class={merge(s.tabpanel, 'flex mt-2g gap-2g')}
						data-pending={workspaceStore.isAnalyzing.value || undefined}
						inert={workspaceStore.isAnalyzing.value}
						aria-busy={workspaceStore.isAnalyzing.value}
					>
						<Filters />
						<GlyphGrid class="flex-grow-1" />
					</div>

					<Footer class="mt-3g" />
				</section>
			) : (
				<section class="min-h-100dvh pbs-8g">
					<Intro />
					<DropZone
						class="mt-3g"
						dragAndDrop={dragAndDrop}
					/>
				</section>
			)}
		</div>
	)
}
