import { useComputed, type ReadonlySignal } from '@preact/signals'

import { trackEvent } from '@/common/lib/analytics'

import { workspaceStore } from '../model/workspace'
import { ExportView } from '../modules/exporter'
import { FilePicker, type DragAndDropController } from '../modules/file-uploader'
import {
	editorTabId,
	Footer,
	Header,
	useEditorTabs,
	type EditorTabAvailability,
} from '../modules/inspector'
import { LayoutFeaturesView } from '../modules/layout-features/index.ui'
import { CharactersView, focusExcludeUnicodesInput } from '../modules/subsetter/index.ui'
import { VariableAxesView } from '../modules/variable-axes/index.ui'
import s from './FontEditor.module.css'
import { TabPanel } from './TabPanel'

export function FontEditor({
	dragAndDrop,
	tabAvailability,
}: {
	dragAndDrop: DragAndDropController
	tabAvailability: ReadonlySignal<EditorTabAvailability>
}) {
	const availability = tabAvailability.value
	const { activeTab, selectTab } = useEditorTabs(availability)
	const isAnalyzing = useComputed(() => workspaceStore.isAnalyzing.value)
	const pending = useComputed(() => (isAnalyzing.value ? '' : undefined))

	const openExcludeUnicodes = () => {
		trackEvent('export-exclude-unicodes-opened')
		selectTab('subset')
		focusExcludeUnicodesInput()
	}
	const openCharacters = () => {
		selectTab('subset')
		document.getElementById(editorTabId('subset'))?.focus()
	}

	return (
		<section class={s.editor}>
			<Header
				activeTab={activeTab.value}
				leading={
					<FilePicker
						class={s.picker}
						dragAndDrop={dragAndDrop}
					/>
				}
				onTabChange={selectTab}
			/>

			<div
				class={s.main}
				data-pending={pending}
				inert={isAnalyzing}
				aria-busy={isAnalyzing}
			>
				<TabPanel
					activeTab={activeTab.value}
					class={s['tab-panel']}
					tab="subset"
				>
					<CharactersView />
				</TabPanel>

				{availability.hasLayoutFeatures && (
					<TabPanel
						activeTab={activeTab.value}
						class={s['tab-panel']}
						tab="layout-features"
					>
						{activeTab.value === 'layout-features' && <LayoutFeaturesView />}
					</TabPanel>
				)}

				{availability.isVariable && (
					<TabPanel
						activeTab={activeTab.value}
						class={s['tab-panel']}
						tab="variable-axes"
					>
						{activeTab.value === 'variable-axes' && <VariableAxesView />}
					</TabPanel>
				)}

				<TabPanel
					activeTab={activeTab.value}
					class={s['tab-panel']}
					tab="export"
				>
					{activeTab.value === 'export' && (
						<ExportView
							onOpenCharacters={openCharacters}
							onOpenExcludeUnicodes={openExcludeUnicodes}
							onTabChange={selectTab}
						/>
					)}
				</TabPanel>
			</div>

			<Footer class={s.footer} />
		</section>
	)
}
