import type { ComponentChildren, TargetedKeyboardEvent } from 'preact'

import { useComputed } from '@preact/signals'

import { merge } from '@/common/lib/merge'
import { workspaceStore } from '@/modules/root/model/workspace'

import { getTabId, getTabPanelId, getTabsForFont, type EditorTabId } from '../config/tabs'
import s from './Header.module.css'

export function Header({
	activeTab,
	class: className,
	leading,
	onTabChange,
}: {
	activeTab: EditorTabId
	class?: string
	leading?: ComponentChildren
	onTabChange: (tab: EditorTabId) => void
}) {
	const meta = useComputed(() => workspaceStore.fontMeta.value)

	const styleLabel = useComputed(() => {
		const current = meta.value
		if (!current) return null

		if (current.isVariable) return 'Variable'

		const parts: string[] = []
		if (current.weight != null) parts.push(`Weight ${current.weight}`)
		if (current.width != null && current.width !== 100) parts.push(`Width ${current.width}%`)

		return parts.length > 0 ? parts.join(' · ') : null
	})

	if (!meta.value) return

	const tabs = getTabsForFont(meta.value.isVariable)

	const onTabKeyDown = (event: TargetedKeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
		let nextIndex: number | undefined

		switch (event.key) {
			case 'ArrowLeft':
				nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
				break
			case 'ArrowRight':
				nextIndex = (currentIndex + 1) % tabs.length
				break
			case 'End':
				nextIndex = tabs.length - 1
				break
			case 'Home':
				nextIndex = 0
				break
		}

		if (nextIndex == null) return
		event.preventDefault()
		onTabChange(tabs[nextIndex].id)

		const nextTab = event.currentTarget.parentElement?.children.item(nextIndex)
		if (nextTab instanceof HTMLButtonElement) nextTab.focus()
	}

	return (
		<header class={merge(s.header, className)}>
			<div class={s.meta}>
				<span class={s.title}>{meta.value.fullName ?? workspaceStore.fontName.value}</span>

				{styleLabel.value && <span>{styleLabel.value}</span>}

				<span>{meta.value.format}</span>
			</div>

			{leading}

			<div class={s.scroller}>
				<div
					class={s.tablist}
					role="tablist"
					aria-label="Font editor"
				>
					{tabs.map((tab, index) => {
						const selected = tab.id === activeTab

						return (
							<button
								key={tab.id}
								id={getTabId(tab.id)}
								class={s.trigger}
								type="button"
								role="tab"
								aria-controls={getTabPanelId(tab.id)}
								aria-selected={selected}
								tabIndex={selected ? 0 : -1}
								onClick={() => onTabChange(tab.id)}
								onKeyDown={(event) => onTabKeyDown(event, index)}
							>
								{tab.label}
							</button>
						)
					})}
				</div>
			</div>
		</header>
	)
}
