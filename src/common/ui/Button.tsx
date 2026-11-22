import type { ButtonHTMLAttributes } from 'preact'

import { merge } from '../lib/merge'
import s from './Button.module.css'

type Color = 'primary' | 'secondary'
type Size = 's' | 'm'
type Modifier = 'inline' | 'inline-on-desktop'

interface Props extends ButtonHTMLAttributes {
	color?: Color
	size?: Size
	modifier?: Modifier
	withIcon?: boolean
	isIcon?: boolean
	blockBleed?: boolean
}

export function Button({
	size = 'm',
	type = 'button',
	class: className,
	children,
	color = 'primary',
	modifier,
	withIcon = false,
	isIcon = false,
	blockBleed = false,
	...props
}: Props) {
	return (
		<button
			class={merge(
				s.button,
				s[`_color-${color}`],
				s[`_size-${size}`],
				modifier && s[`_${modifier}`],
				withIcon && s['_compensate-icon'],
				blockBleed && s['_block-bleed'],
				className,
			)}
			type={type}
			{...props}
		>
			{children}
		</button>
	)
}
