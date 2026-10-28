import type { ComponentChildren } from 'preact'

import { useSignal } from '@preact/signals'
import { useLayoutEffect, useRef } from 'preact/hooks'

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

	const items = useSignal([{ key: contentKey, node: children }])
	let visibleItems = items.value

	if (visibleItems[visibleItems.length - 1].key !== contentKey) {
		visibleItems = [...visibleItems, { key: contentKey, node: children }].slice(-2)
		items.value = visibleItems
	}

	useLayoutEffect(() => {
		if (isInitial.current) {
			isInitial.current = false
			return
		}

		const container = containerRef.current
		if (!container || visibleItems.length === 1) return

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

		const oldKey = visibleItems[0].key

		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			items.value = items.peek().filter((item) => item.key !== oldKey)
			return
		}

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
				{ height: `${oldRect.height}px`, width: `${oldRect.width}px` },
				{ height: `${newRect.height}px`, width: `${newRect.width}px` },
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
				items.value = items.peek().filter((item) => item.key !== oldKey)
			}
		}

		newChild.animate([{ transform: 'scale(0.95)' }, { transform: 'scale(1)' }], {
			duration: DURATION,
			easing: EASE,
			fill: 'both',
		})

		newChild.animate([{ opacity: 0 }, { opacity: 1 }], {
			delay: getFadeDuration(0.25),
			duration: getFadeDuration(0.5),
			easing: 'linear',
			fill: 'both',
		})

		return () => {
			isCancelled = true
		}
	}, [visibleItems, contentKey, items])

	return (
		<span
			ref={containerRef}
			class="relative inline-block align-baseline will-change-[width,height]"
		>
			{visibleItems.map((item) => (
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
