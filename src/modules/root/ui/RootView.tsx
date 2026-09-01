import { Toast } from '@/common/ui/Toast'
import { applyPwaUpdate, pwaUpdateAvailable } from '@/core/pwa'

import { useEngineWarmup } from '../lib/useEngineWarmup'
import { useSelectionSessionStorage } from '../lib/useSelectionSessionStorage'
import { FAILURE_DEFINITIONS } from '../model/failure'
import { workspaceStore } from '../model/workspace'
import { DropOverlay, DropZone, FilePicker, Intro, useDragAndDrop } from '../modules/file-uploader'
import { Footer, Header } from '../modules/inspector'
import { GlyphGrid } from '../modules/subsetter'
import { Filters } from '../modules/subsetter/ui/Filters'
import s from './RootView.module.css'

const processDroppedFile = (file: File) => workspaceStore.processFile(file, 'drop')

export function RootView() {
	useEngineWarmup()
	useSelectionSessionStorage()

	const dragAndDrop = useDragAndDrop(processDroppedFile)
	const hasFont = workspaceStore.fontData.value !== null
	const failure = workspaceStore.failure.value
	const updateAvailable = pwaUpdateAvailable.value

	return (
		<div class={s.root}>
			<DropOverlay dragAndDrop={dragAndDrop} />

			<Toast
				message={failure ? FAILURE_DEFINITIONS[failure].message : null}
				modifier="error"
				placement={hasFont ? 'bottom-right' : 'bottom-center'}
				raised={hasFont}
				onDismiss={workspaceStore.clearFailure}
			/>

			<Toast
				actionLabel="Reload"
				message={
					updateAvailable && !failure && !hasFont
						? 'A new version is available. Reload to update.'
						: null
				}
				placement={hasFont ? 'bottom-right' : 'bottom-center'}
				raised={hasFont}
				onDismiss={applyPwaUpdate}
			/>

			{hasFont ? (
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
