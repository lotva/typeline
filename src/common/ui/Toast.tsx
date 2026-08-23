import { useRef } from 'preact/hooks'

import { merge } from '../lib/merge'
import s from './Toast.module.css'

type Modifier = 'error'
type Placement = 'bottom-center' | 'bottom-right'

interface Props {
	class?: string
	message: string | null
	modifier?: Modifier
	placement?: Placement
	raised?: boolean
	onDismiss(): void
}

export function Toast({
	class: className,
	message,
	modifier,
	placement = 'bottom-center',
	raised = false,
	onDismiss,
}: Props) {
	const lastMessage = useRef(message)
	const lastPlacement = useRef(placement)
	const lastRaised = useRef(raised)

	if (message !== null) {
		// Keep layout stable through the close animation:

		lastMessage.current = message
		lastPlacement.current = placement
		lastRaised.current = raised
	}

	const isOpen = message !== null

	return (
		<div
			class={merge(
				s.toast,
				s.transitions,
				s[`_placement-${lastPlacement.current}`],
				lastRaised.current && s._raised,
				isOpen && s['_is-open'],
				modifier && s[`_${modifier}`],
				className,
			)}
			role={modifier === 'error' ? 'alert' : 'status'}
			aria-atomic="true"
			aria-hidden={!isOpen}
			inert={!isOpen}
		>
			<p class={s.message}>{lastMessage.current}</p>
			<button
				class={s.dismiss}
				type="button"
				onClick={onDismiss}
			>
				Dismiss
			</button>
		</div>
	)
}
