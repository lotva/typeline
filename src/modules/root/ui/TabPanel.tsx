import type { ComponentChildren } from 'preact'

import { merge } from '@/common/lib/merge'

import { editorTabId, editorTabPanelId, type EditorTabId } from '../modules/inspector'
import s from './TabPanel.module.css'

export function TabPanel({
	activeTab,
	class: className,
	children,
	tab,
}: {
	activeTab: EditorTabId
	class?: string
	children?: ComponentChildren
	tab: EditorTabId
}) {
	return (
		<section
			id={editorTabPanelId(tab)}
			class={merge(s.panel, className)}
			role="tabpanel"
			tabIndex={0}
			aria-labelledby={editorTabId(tab)}
			hidden={activeTab !== tab}
		>
			{children}
		</section>
	)
}
