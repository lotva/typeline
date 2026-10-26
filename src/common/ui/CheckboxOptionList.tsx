import type { ComponentChildren, HTMLAttributes, Ref } from 'preact'

import { merge } from '../lib/merge'
import s from './CheckboxOptionList.module.css'
import { useCheckboxOptionDrag } from './useCheckboxOptionDrag'

export function CheckboxOptionList({
	children,
	class: className,
	columns,
	ref,
	style,
}: {
	children: ComponentChildren
	class?: string
	columns?: 1 | 3
	ref?: Ref<HTMLDivElement>
	style?: HTMLAttributes<HTMLDivElement>['style']
}) {
	const { onPointerDown, onClickCapture } = useCheckboxOptionDrag()

	return (
		<div
			class={merge(s.list, className)}
			data-columns={columns}
			ref={ref}
			style={style}
			onPointerDown={onPointerDown}
			onClickCapture={onClickCapture}
		>
			{children}
		</div>
	)
}
