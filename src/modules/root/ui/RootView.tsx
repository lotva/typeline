import type { ComponentChildren } from 'preact'

import { useSignal } from '@preact/signals'

import { merge } from '@/common/lib/merge'
import { Toast } from '@/common/ui/Toast'
import { applyPwaUpdate, pwaUpdateAvailable } from '@/core/pwa'

import { useEngineWarmup } from '../lib/useEngineWarmup'
import { useSelectionSessionStorage } from '../lib/useSelectionSessionStorage'
import { FAILURE_DEFINITIONS } from '../model/failure'
import { workspaceStore } from '../model/workspace'
import { DropOverlay, DropZone, FilePicker, Intro, useDragAndDrop } from '../modules/file-uploader'
import {
	EDITOR_TABS,
	Footer,
	Header,
	editorTabId,
	editorTabPanelId,
	type EditorTabId,
} from '../modules/inspector'
import { GlyphGrid } from '../modules/subsetter'
import { Filters } from '../modules/subsetter/ui/Filters'
import s from './RootView.module.css'

const processDroppedFile = (file: File) => workspaceStore.processFile(file, 'drop')

function TabPanel({
	activeTab,
	children,
	class: className,
	tab,
}: {
	activeTab: EditorTabId
	children?: ComponentChildren
	class?: string
	tab: EditorTabId
}) {
	return (
		<section
			id={editorTabPanelId(tab)}
			class={merge(s.panel, className)}
			role="tabpanel"
			tabIndex={0}
			aria-labelledby={editorTabId(tab)}
			hidden={activeTab !== tab}
		>
			{children}
		</section>
	)
}

export function RootView() {
	const activeTab = useSignal<EditorTabId>('subset')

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
					<Header
						activeTab={activeTab.value}
						leading={<FilePicker dragAndDrop={dragAndDrop} />}
						onTabChange={(tab) => {
							activeTab.value = tab
						}}
					/>

					<main
						class={s.main}
						data-pending={workspaceStore.isAnalyzing.value || undefined}
						inert={workspaceStore.isAnalyzing.value}
						aria-busy={workspaceStore.isAnalyzing.value}
					>
						<TabPanel
							activeTab={activeTab.value}
							class={s.workspace}
							tab="subset"
						>
							<Filters />
							<GlyphGrid class={s.glyphs} />
						</TabPanel>

						{EDITOR_TABS.filter((tab) => tab.id !== 'subset').map((tab) => (
							<TabPanel
								key={tab.id}
								activeTab={activeTab.value}
								tab={tab.id}
							>
								{tab.id === 'export' ? 'Export settings.' : null}
							</TabPanel>
						))}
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
