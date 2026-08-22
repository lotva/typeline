import { Checkbox, type CheckboxProps } from '@/common/ui/Checkbox'

import s from './CheckboxOption.module.css'

export type CheckboxOptionProps = Omit<CheckboxProps, 'class'>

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
