import { merge } from '@/common/lib/merge'
import { workspaceStore } from '@/modules/root/model/workspace'

import type { DragAndDropController } from '../lib/useDragAndDrop'

import { useFilePicker } from '../lib/useFilePicker'
import s from './FilePicker.module.css'
import { FontFileInput } from './FontFileInput'

export function FilePicker({
	class: className,
	dragAndDrop,
}: {
	class?: string
	dragAndDrop: DragAndDropController
}) {
	const filePicker = useFilePicker()

	return (
		<>
			<button
				class={merge(s.button, dragAndDrop.zoneDragOver.value && s['_is-drag-over'], className)}
				type="button"
				aria-label="Choose another file"
				aria-busy={workspaceStore.isAnalyzing.value || undefined}
				onClick={filePicker.chooseFile}
				{...dragAndDrop.zoneHandlers}
			>
				<span aria-hidden="true">
					+<span class={s.label}> Choose another file</span>
				</span>
			</button>
			<FontFileInput filePicker={filePicker} />
		</>
	)
}
