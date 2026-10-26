import { useLayoutEffect } from 'preact/hooks'
import 'microlighter/themes/min.css'

import { scheduleSyntaxHighlight } from '../lib/syntax-highlight'

export function HighlightedCode({
	children,
	class: className,
	language,
}: {
	children: string
	class?: string
	language: 'css' | 'powershell'
}) {
	useLayoutEffect(() => {
		void scheduleSyntaxHighlight()
	}, [children])

	return (
		<pre class={className}>
			<code class={`language-${language}`}>{children}</code>
		</pre>
	)
}
