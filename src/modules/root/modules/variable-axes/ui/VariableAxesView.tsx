import { previewFontFamily } from '@/modules/root/lib/usePreviewFontFace'
import { workspaceStore } from '@/modules/root/model/workspace'
import { EditorWorkspace } from '@/modules/root/ui/EditorWorkspace'

import { AxisPreviews } from './AxisPreviews'
import { AxisRanges } from './AxisRanges'
import { NamedInstances } from './NamedInstances'
import s from './VariableAxesView.module.css'

export function VariableAxesView() {
	const meta = workspaceStore.fontMeta.value
	if (!meta?.variableAxes.length) return null

	const variation = workspaceStore.variation

	return (
		<EditorWorkspace>
			<EditorWorkspace.Sidebar>
				<div class={s.sidebar}>
					<NamedInstances variation={variation} />
					<AxisRanges
						axes={meta.variableAxes}
						variation={variation}
					/>
				</div>
			</EditorWorkspace.Sidebar>
			<EditorWorkspace.Content>
				<AxisPreviews
					fontFamily={previewFontFamily}
					meta={meta}
					selections={variation.selections}
				/>
			</EditorWorkspace.Content>
		</EditorWorkspace>
	)
}
