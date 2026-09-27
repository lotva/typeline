import type { TextareaHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import input from './Input.module.css'
import s from './Textarea.module.css'

type Props = TextareaHTMLAttributes

export function Textarea({ rows = 1, ...props }: Props) {
	return (
		<textarea
			rows={rows}
			{...props}
			class={merge(input.input, s.textarea, props.class)}
		/>
	)
}
