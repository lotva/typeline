import type { AccessibleInputHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Input.module.css'

type Props = AccessibleInputHTMLAttributes

export function Input(props: Props) {
	return (
		<input
			type="text"
			{...props}
			class={merge(s.input, props.class)}
		/>
	)
}
