import type { ComponentChildren } from 'preact'

import { useLayoutEffect, useRef, useState } from 'preact/hooks'

const DURATION = 400
const EASE = 'cubic-bezier(0.19, 1, 0.22, 1)'
const MAX_FADE_DURATION = 150

function getFadeDuration(fraction: number) {
	return Math.min(DURATION * fraction, MAX_FADE_DURATION)
}

export function Crossfade({
	contentKey,
	children,
}: {
	contentKey: string | number | boolean
	children: ComponentChildren
}) {
	const containerRef = useRef<HTMLSpanElement>(null)
	const isInitial = useRef(true)

	const [items, setItems] = useState([{ key: contentKey, node: children }])

	if (items[items.length - 1].key !== contentKey) {
		setItems((prev) => [...prev, { key: contentKey, node: children }].slice(-2))
	}

	useLayoutEffect(() => {
		if (isInitial.current) {
			isInitial.current = false
			return
		}

		const container = containerRef.current
		if (!container || items.length === 1) return

		let isCancelled = false

		const oldChild = container.firstElementChild
		const newChild = container.lastElementChild

		if (
			!(oldChild instanceof HTMLElement) ||
			!(newChild instanceof HTMLElement) ||
			oldChild === newChild
		) {
			return
		}

		const oldKey = items[0].key

		newChild.style.position = ''
		newChild.style.top = ''
		newChild.style.left = ''
		newChild.style.width = ''
		newChild.style.height = ''

		const oldRect = oldChild.getBoundingClientRect()
		const newRect = newChild.getBoundingClientRect()

		oldChild.style.position = 'absolute'
		oldChild.style.top = '0'
		oldChild.style.left = '0'
		oldChild.style.width = `${oldRect.width}px`
		oldChild.style.height = `${oldRect.height}px`

		container.animate(
			[
				{ width: `${oldRect.width}px`, height: `${oldRect.height}px` },
				{ width: `${newRect.width}px`, height: `${newRect.height}px` },
			],
			{ duration: DURATION, easing: EASE },
		)

		oldChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.95)' }], {
			duration: DURATION,
			easing: EASE,
			fill: 'both',
		})

		const exitOpacity = oldChild.animate([{ opacity: 1 }, { opacity: 0 }], {
			duration: getFadeDuration(0.25),
			easing: 'linear',
			fill: 'both',
		})

		exitOpacity.onfinish = () => {
			if (!isCancelled) {
				setItems((prev) => prev.filter((i) => i.key !== oldKey))
			}
		}

		newChild.animate([{ transform: 'scale(0.95)' }, { transform: 'scale(1)' }], {
			duration: DURATION,
			easing: EASE,
			fill: 'both',
		})

		newChild.animate([{ opacity: 0 }, { opacity: 1 }], {
			duration: getFadeDuration(0.5),
			delay: getFadeDuration(0.25),
			easing: 'linear',
			fill: 'both',
		})

		return () => {
			isCancelled = true
		}
	}, [items, contentKey])

	return (
		<span
			ref={containerRef}
			class="relative inline-block align-baseline will-change-[width,height]"
		>
			{items.map((item) => (
				<span
					key={String(item.key)}
					class="inline-block align-baseline whitespace-nowrap origin-center will-change-[opacity,transform]"
				>
					{item.node}
				</span>
			))}
		</span>
	)
}
