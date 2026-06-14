import type { ButtonHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Button.module.css'

type Color = 'primary' | 'secondary'

interface Props extends ButtonHTMLAttributes {
	withIcon?: boolean
	color?: Color
}

export function Button({
	type = 'button',
	class: className,
	children,
	color = 'primary',
	withIcon = false,
	...props
}: Props) {
	return (
		<button
			class={merge(
				s.button,
				s[`_color-${color}`],
				withIcon ? s['_compensate-icon'] : undefined,
				className,
			)}
			type={type}
			{...props}
		>
			{children}
		</button>
	)
}
