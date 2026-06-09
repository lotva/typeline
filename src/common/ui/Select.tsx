import type { OptionHTMLAttributes, SelectHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Select.module.css'

interface ISelectProps extends SelectHTMLAttributes {}
interface IOptionsProps extends OptionHTMLAttributes {}

const Select = ({ children, class: className = '', ...props }: ISelectProps) => {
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

const SelectOption = ({ children, className, ...props }: IOptionsProps) => {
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
