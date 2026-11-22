import type { HTMLAttributes } from 'preact'

import { useLayoutEffect } from 'preact/hooks'
import 'microlighter/themes/min.css'

import { scheduleSyntaxHighlight } from '../lib/syntax-highlight'

type HighlightedCodeProps = Omit<HTMLAttributes<HTMLPreElement>, 'children'> & {
	children: string
	language: 'css' | 'powershell'
}

export function HighlightedCode({ children, language, ...props }: HighlightedCodeProps) {
	useLayoutEffect(() => {
		void scheduleSyntaxHighlight()
	}, [children])

	return (
		<pre {...props}>
			<code class={`language-${language}`}>{children}</code>
		</pre>
	)
}
