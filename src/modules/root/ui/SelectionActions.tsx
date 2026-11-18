import type { ButtonHTMLAttributes } from 'preact'

import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'

export function SelectionActions({
	allDisabled,
	clearDisabled,
	class: className,
	selectAllAriaLabel,
	clearAriaLabel,
	onSelectAll,
	onClear,
}: {
	allDisabled: ButtonHTMLAttributes['disabled']
	clearDisabled: ButtonHTMLAttributes['disabled']
	class?: string
	selectAllAriaLabel: string
	clearAriaLabel: string
	onSelectAll(): void
	onClear(): void
}) {
	return (
		<div class={merge('flex gap-0.25g', className)}>
			<Button
				class="flex-1 flex-auto"
				color="secondary"
				disabled={allDisabled}
				aria-label={selectAllAriaLabel}
				onClick={onSelectAll}
			>
				Select all
			</Button>
			<Button
				class="flex-1 flex-auto"
				color="secondary"
				disabled={clearDisabled}
				aria-label={clearAriaLabel}
				onClick={onClear}
			>
				Clear
			</Button>
		</div>
	)
}
