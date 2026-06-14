import type { InputHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Input.module.css'

interface Props extends InputHTMLAttributes {}

export function Input({ type = 'text', class: className, ...props }: Props) {
	return (
		<input
			class={merge(s.input, className)}
			type={type}
			{...props}
		/>
	)
}
