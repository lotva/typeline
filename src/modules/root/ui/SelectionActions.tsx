import type { ButtonHTMLAttributes } from 'preact'

import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'

export function SelectionActions({
	allDisabled,
	clearDisabled,
	class: className,
	onSelectAll,
	onClear,
}: {
	allDisabled: ButtonHTMLAttributes['disabled']
	clearDisabled: ButtonHTMLAttributes['disabled']
	class?: string
	onSelectAll(): void
	onClear(): void
}) {
	return (
		<div class={merge('flex gap-0.25g', className)}>
			<Button
				class="flex-1 flex-auto"
				color="secondary"
				disabled={allDisabled}
				onClick={onSelectAll}
			>
				Select all
			</Button>
			<Button
				class="flex-1 flex-auto"
				color="secondary"
				disabled={clearDisabled}
				onClick={onClear}
			>
				Clear
			</Button>
		</div>
	)
}
