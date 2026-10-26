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
	const tabs = useComputed(() => {
		const meta = workspaceStore.fontMeta.value

		return getTabsForFont({
			hasLayoutFeatures: (meta?.layoutFeatures.length ?? 0) > 0,
			isVariable: meta?.isVariable ?? false,
		})
	})
	const title = useComputed(
		() => workspaceStore.fontMeta.value?.fullName ?? workspaceStore.fontName.value,
	)
	const format = useComputed(() => workspaceStore.fontMeta.value?.format ?? '')

	const styleLabel = useComputed(() => {
		const current = workspaceStore.fontMeta.value
		if (!current) return null

		if (current.isVariable) return 'Variable'

		const parts: string[] = []
		if (current.weight != null) parts.push(`Weight ${current.weight}`)
		if (current.width != null && current.width !== 100) parts.push(`Width ${current.width}%`)

		return parts.length > 0 ? parts.join(' · ') : null
	})
	const hideStyleLabel = useComputed(() => styleLabel.value === null)

	const availableTabs = tabs.value

	const onTabKeyDown = (event: TargetedKeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
		let nextIndex: number | undefined

		switch (event.key) {
			case 'ArrowLeft':
				nextIndex = (currentIndex - 1 + availableTabs.length) % availableTabs.length
				break
			case 'ArrowRight':
				nextIndex = (currentIndex + 1) % availableTabs.length
				break
			case 'End':
				nextIndex = availableTabs.length - 1
				break
			case 'Home':
				nextIndex = 0
				break
		}

		if (nextIndex == null) return
		event.preventDefault()
		onTabChange(availableTabs[nextIndex].id)

		const nextTab = event.currentTarget.parentElement?.children.item(nextIndex)
		if (nextTab instanceof HTMLButtonElement) nextTab.focus()
	}

	return (
		<header class={merge(s.header, className)}>
			<div class={s.meta}>
				<span class={s.title}>{title}</span>

				<span hidden={hideStyleLabel}>{styleLabel}</span>

				<span>{format}</span>
			</div>

			{leading}

			<div class={s.scroller}>
				<div
					class={s.tablist}
					role="tablist"
					aria-label="Font editor"
				>
					{availableTabs.map((tab, index) => {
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
