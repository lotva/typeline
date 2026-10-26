import { highlightAll } from 'microlighter'

let pending: Promise<void> | null = null
let rerun = false

/**
 * MicroLighter shares one CSS.highlights registry, so process all code blocks in one scan.
 */
export function scheduleSyntaxHighlight() {
	if (!Reflect.has(CSS, 'highlights') || !Reflect.has(globalThis, 'Highlight')) {
		return Promise.resolve()
	}

	if (pending) {
		rerun = true
		return pending
	}

	pending = Promise.resolve()
		.then(() => highlightAll())
		.then(() => undefined)
		.catch((error: unknown) => {
			console.error('Syntax highlighting failed:', error)
		})
		.finally(() => {
			pending = null

			if (rerun) {
				rerun = false
				void scheduleSyntaxHighlight()
			}
		})

	return pending
}
