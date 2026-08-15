import { useEngineWarmup } from '../lib/useEngineWarmup'
import { useSelectionSessionStorage } from '../lib/useSelectionSessionStorage'
import { workspaceStore } from '../model/workspace'
import { DropOverlay, DropZone, FilePicker, Intro, useDragAndDrop } from '../modules/file-uploader'
import { Footer, Header } from '../modules/inspector'
import { GlyphGrid } from '../modules/subsetter'
import { Filters } from '../modules/subsetter/ui/Filters'
import s from './RootView.module.css'

export function RootView() {
	useEngineWarmup()
	useSelectionSessionStorage()

	const dragAndDrop = useDragAndDrop(workspaceStore.processFile)

	return (
		<div class={s.root}>
			<DropOverlay dragAndDrop={dragAndDrop} />

			{workspaceStore.fontData.value ? (
				<section class={s.editor}>
					<Header leading={<FilePicker dragAndDrop={dragAndDrop} />} />

					<main
						class={s.workspace}
						data-pending={workspaceStore.isAnalyzing.value || undefined}
						inert={workspaceStore.isAnalyzing.value}
						aria-busy={workspaceStore.isAnalyzing.value}
					>
						<Filters />
						<GlyphGrid class={s.glyphs} />
					</main>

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
