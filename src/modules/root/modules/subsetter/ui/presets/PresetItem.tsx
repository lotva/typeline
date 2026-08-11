import type { ComponentChildren } from 'preact'

import { merge } from '@/common/lib/merge'

import { CheckboxOption, type CheckboxOptionProps } from '../CheckboxOption'
import s from './PresetItem.module.css'

interface PresetItemProps extends CheckboxOptionProps {
	action?: ComponentChildren
	class?: string
	presetId?: string
}

export function PresetItem({
	action,
	class: className,
	children,
	presetId,
	title,
	...inputProps
}: PresetItemProps) {
	return (
		<div
			class={merge(s.root, className)}
			data-drag-key={presetId}
			data-drag-type={presetId ? 'preset' : undefined}
		>
			<CheckboxOption
				title={title}
				{...inputProps}
			>
				{children}
			</CheckboxOption>

			{action}
		</div>
	)
}
