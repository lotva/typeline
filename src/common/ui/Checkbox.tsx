import type { AccessibleInputHTMLAttributes, Signalish } from 'preact'

import { merge } from '../lib/merge'
import s from './Checkbox.module.css'

export type CheckboxProps = Omit<
	Extract<AccessibleInputHTMLAttributes, { type: Signalish<'checkbox'> }>,
	'type'
>

export function Checkbox({ class: className, ...props }: CheckboxProps) {
	return (
		<input
			class={merge(s.checkbox, className)}
			type="checkbox"
			{...props}
		/>
	)
}
