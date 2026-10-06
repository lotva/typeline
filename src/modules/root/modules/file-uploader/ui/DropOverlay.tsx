import { useComputed } from '@preact/signals'

import { merge } from '@/common/lib/merge'

import type { DragAndDropController } from '../lib/useDragAndDrop'

import s from './DropOverlay.module.css'

export function DropOverlay({ dragAndDrop }: { dragAndDrop: DragAndDropController }) {
	const className = useComputed(() =>
		merge(s.overlay, dragAndDrop.globalDragOver.value && s['_is-visible']),
	)

	return (
		<div
			class={className}
			aria-hidden="true"
		/>
	)
}
