import type { ButtonHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Button.module.css'

interface Props extends ButtonHTMLAttributes {
	withIcon?: boolean
}

export function Button({
	type = 'button',
	class: className,
	children,
	withIcon = false,
	...props
}: Props) {
	return (
		<button
			class={merge(s.button, withIcon ? s['_compensate-icon'] : undefined, className)}
			type={type}
			{...props}
		>
			{children}
		</button>
	)
}
