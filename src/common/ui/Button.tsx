import type { ButtonHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Button.module.css'

type Color = 'primary' | 'secondary'
type Modifier = 'inline'

interface Props extends ButtonHTMLAttributes {
	color?: Color
	modifier?: Modifier
	withIcon?: boolean
}

export function Button({
	type = 'button',
	class: className,
	children,
	color = 'primary',
	modifier,
	withIcon = false,
	...props
}: Props) {
	return (
		<button
			class={merge(
				s.button,
				s[`_color-${color}`],
				modifier ? s[`_${modifier}`] : undefined,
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
