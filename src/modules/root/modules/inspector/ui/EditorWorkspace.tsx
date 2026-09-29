import type { ComponentChildren } from 'preact'

import { merge } from '@/common/lib/merge'

import s from './EditorWorkspace.module.css'

type SlotProps = {
	children: ComponentChildren
	class?: string
}

function Root({ children, class: className }: SlotProps) {
	return <div class={merge(s.root, className)}>{children}</div>
}

function Sidebar({ children, class: className }: SlotProps) {
	return (
		<aside
			class={merge(s.sidebar, className)}
			data-editor-sidebar=""
		>
			{children}
		</aside>
	)
}

function Content({ children, class: className }: SlotProps) {
	return (
		<div
			class={merge(s.content, className)}
			data-editor-content=""
		>
			{children}
		</div>
	)
}

export const EditorWorkspace = Object.assign(Root, { Content, Sidebar })
