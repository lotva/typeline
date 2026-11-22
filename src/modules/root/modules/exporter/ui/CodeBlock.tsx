import type { ComponentChildren } from 'preact'

import { useComputed, useSignal } from '@preact/signals'
import { useEffect, useId, useRef } from 'preact/hooks'

import { Button } from '@/common/ui/Button'
import { HighlightedCode } from '@/common/ui/HighlightedCode'

import s from './CodeBlock.module.css'

export function CodeBlock({
	children,
	footer,
	language,
	onCopy,
	onCopyError,
	title,
}: {
	children: string
	footer?: ComponentChildren
	language: 'css' | 'powershell'
	onCopy?: () => void
	onCopyError?: (error: unknown) => void
	title: string
}) {
	const titleId = useId()
	const copied = useSignal(false)

	const copyIcon = useComputed(() => (copied.value ? 'i-ph-check-bold' : 'i-ph-copy-bold'))
	const copyLabel = useComputed(() => (copied.value ? 'Copied' : 'Copy'))

	const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

	useEffect(() => () => clearTimeout(resetTimer.current), [])

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(children)
			onCopy?.()
			copied.value = true

			clearTimeout(resetTimer.current)
			resetTimer.current = setTimeout(() => {
				copied.value = false
			}, 1500)
		} catch (error) {
			console.error('Code copy failed:', error)
			onCopyError?.(error)
		}
	}

	return (
		<section
			class={s.root}
			data-syntax-theme="min"
		>
			<header class={s.header}>
				<h2
					id={titleId}
					class={s.title}
				>
					{title}
				</h2>

				<Button
					class={s.copy}
					color="secondary"
					size="s"
					blockBleed
					modifier="inline-on-desktop"
					onClick={copy}
				>
					<span
						class={copyIcon}
						aria-hidden="true"
					/>{' '}
					<span>{copyLabel}</span>
				</Button>
			</header>

			<HighlightedCode
				class={s.pre}
				language={language}
				tabIndex={0}
				aria-labelledby={titleId}
			>
				{children}
			</HighlightedCode>

			{footer && <div class={s.footer}>{footer}</div>}
		</section>
	)
}
