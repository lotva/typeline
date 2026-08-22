import type { AccessibleSelectHTMLAttributes, OptionHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Select.module.css'

type SelectProps = AccessibleSelectHTMLAttributes
type OptionProps = OptionHTMLAttributes

const Select = ({ children, class: className = '', ...props }: SelectProps) => {
	return (
		<div class={merge(s.root, className)}>
			<select
				class={s.select}
				{...props}
			>
				{children}
			</select>

			<span
				class={s.chevron}
				aria-hidden="true"
			>
				<span class={s.icon}>›</span>
			</span>
		</div>
	)
}

const SelectOption = ({ children, className, ...props }: OptionProps) => {
	return (
		<option
			class={merge(s.option, className)}
			{...props}
		>
			{children}
		</option>
	)
}

Select.Option = SelectOption

export { Select }
