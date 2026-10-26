import type { ComponentChildren } from 'preact'

import { merge } from '@/common/lib/merge'
import { CheckboxOption, type CheckboxOptionProps } from '@/common/ui/CheckboxOption'

import s from './PresetItem.module.css'

interface PresetItemProps extends CheckboxOptionProps {
	action?: ComponentChildren
	class?: string
}

export function PresetItem({
	action,
	class: className,
	children,
	title,
	...inputProps
}: PresetItemProps) {
	return (
		<div class={merge(s.root, className)}>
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
