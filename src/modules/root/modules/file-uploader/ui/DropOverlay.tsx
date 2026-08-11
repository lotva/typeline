import { merge } from '@/common/lib/merge'

import type { DragAndDropController } from '../lib/useDragAndDrop'

import s from './DropOverlay.module.css'

export function DropOverlay({ dragAndDrop }: { dragAndDrop: DragAndDropController }) {
	return (
		<div
			class={merge(s.overlay, dragAndDrop.globalDragOver.value && s._visible)}
			aria-hidden="true"
		/>
	)
}
