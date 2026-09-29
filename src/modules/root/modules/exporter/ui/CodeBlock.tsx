import type { ComponentChildren } from 'preact'

import { useComputed, useSignal } from '@preact/signals'
import 'microlighter/themes/min.css'
import { useLayoutEffect, useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'

import { scheduleSyntaxHighlight } from '../lib/syntax-highlight'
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

	useLayoutEffect(() => {
		void scheduleSyntaxHighlight()

		return () => {
			clearTimeout(resetTimer.current)
		}
	}, [children])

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

			<pre class={s.pre}>
				<code class={`language-${language}`}>{children}</code>
			</pre>

			{footer && <div class={s.footer}>{footer}</div>}
		</section>
	)
}
