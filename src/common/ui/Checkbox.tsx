import type { InputHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Checkbox.module.css'

interface Props extends Omit<InputHTMLAttributes, 'type'> {}

export function Checkbox({ class: className, ...props }: Props) {
	return (
		<input
			class={merge(s.checkbox, className)}
			type="checkbox"
			{...props}
		/>
	)
}
