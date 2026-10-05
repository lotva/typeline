import type { ComponentChildren } from 'preact'

import { trackEvent } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'
import { Toast } from '@/common/ui/Toast'
import { applyPwaUpdate, pwaUpdateAvailable } from '@/core/pwa'

import { useEngineWarmup } from '../lib/useEngineWarmup'
import { usePreviewFontFace } from '../lib/usePreviewFontFace'
import { useSelectionSessionStorage } from '../lib/useSelectionSessionStorage'
import { FAILURE_DEFINITIONS } from '../model/failure'
import { workspaceStore } from '../model/workspace'
import { ExportView } from '../modules/exporter'
import { DropOverlay, DropZone, FilePicker, Intro, useDragAndDrop } from '../modules/file-uploader'
import {
	editorTabId,
	editorTabPanelId,
	Footer,
	Header,
	useEditorTabs,
	type EditorTabId,
} from '../modules/inspector'
import { CharactersView, focusExcludeUnicodesInput } from '../modules/subsetter'
import { VariableAxesView } from '../modules/variable-axes/ui'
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
	useEngineWarmup()
	useSelectionSessionStorage()
	usePreviewFontFace()

	const isVariable = workspaceStore.fontMeta.value?.isVariable ?? false
	const { activeTab, selectTab } = useEditorTabs(isVariable)

	const dragAndDrop = useDragAndDrop(processDroppedFile)
	const hasFont = workspaceStore.fontData.value !== null
	const failure = workspaceStore.failure.value

	const updateAvailable = pwaUpdateAvailable.value

	const openExcludeUnicodes = () => {
		trackEvent('export-exclude-unicodes-opened')
		selectTab('subset')
		focusExcludeUnicodesInput()
	}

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
						onTabChange={selectTab}
					/>

					<main
						class={s.main}
						data-pending={workspaceStore.isAnalyzing.value || undefined}
						inert={workspaceStore.isAnalyzing.value}
						aria-busy={workspaceStore.isAnalyzing.value}
					>
						<TabPanel
							activeTab={activeTab.value}
							tab="subset"
						>
							<CharactersView />
						</TabPanel>

						<TabPanel
							activeTab={activeTab.value}
							tab="layout-features"
						/>

						{isVariable && (
							<TabPanel
								activeTab={activeTab.value}
								tab="variable-axes"
							>
								{activeTab.value === 'variable-axes' && <VariableAxesView />}
							</TabPanel>
						)}

						<TabPanel
							activeTab={activeTab.value}
							tab="export"
						>
							{activeTab.value === 'export' && (
								<ExportView
									onOpenExcludeUnicodes={openExcludeUnicodes}
									onTabChange={selectTab}
								/>
							)}
						</TabPanel>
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
