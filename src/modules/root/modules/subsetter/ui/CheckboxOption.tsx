import type { InputHTMLAttributes } from 'preact'

import { Checkbox } from '@/common/ui/Checkbox'

import s from './CheckboxOption.module.css'

export interface CheckboxOptionProps extends Omit<InputHTMLAttributes, 'class' | 'type'> {}

export function CheckboxOption({ children, title, ...inputProps }: CheckboxOptionProps) {
	return (
		<label
			class={s.label}
			title={title}
		>
			<Checkbox
				class={s.checkbox}
				{...inputProps}
			/>
			<span>{children}</span>
		</label>
	)
}
