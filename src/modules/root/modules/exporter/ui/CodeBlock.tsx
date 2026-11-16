import type { ComponentChildren } from 'preact'

import { useComputed, useSignal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import { trackEvent, trackFailure } from '@/common/lib/analytics'
import { HighlightedCode } from '@/common/ui/HighlightedCode'

import s from './CodeBlock.module.css'

export function CodeBlock({
	children,
	footer,
	language,
	snippet,
	title,
}: {
	children: string
	footer?: ComponentChildren
	language: 'css' | 'powershell'
	snippet: 'font-face' | 'font-metrics' | 'fonttools' | 'unicode-range'
	title: string
}) {
	const copied = useSignal(false)
	const copyIcon = useComputed(() => (copied.value ? 'i-ph-check-bold' : 'i-ph-copy-bold'))
	const copyLabel = useComputed(() => (copied.value ? 'Copied' : 'Copy'))
	const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

	useEffect(() => () => clearTimeout(resetTimer.current), [])

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(children)
			trackEvent('export-snippet-copied', { snippet })
			copied.value = true

			clearTimeout(resetTimer.current)
			resetTimer.current = setTimeout(() => {
				copied.value = false
			}, 1500)
		} catch (error) {
			console.error('Code copy failed:', error)
			trackFailure('export-copy', error, {
				operation: 'export-copy',
				snippet,
				stage: 'clipboard-write',
			})
		}
	}

	return (
		<section
			class={s.root}
			data-syntax-theme="min"
		>
			<header class={s.header}>
				<h2 class={s.title}>{title}</h2>
				<button
					class={s.copy}
					type="button"
					onClick={copy}
				>
					<span
						class={copyIcon}
						aria-hidden="true"
					/>{' '}
					<span>{copyLabel}</span>
				</button>
			</header>

			<HighlightedCode
				class={s.pre}
				language={language}
			>
				{children}
			</HighlightedCode>

			{footer && <div class={s.footer}>{footer}</div>}
		</section>
	)
}
