export const EDITOR_TABS = [
	{ id: 'subset', label: 'Subset' },
	{ id: 'layout-features', label: 'Layout features' },
	{ id: 'variable-instances', label: 'Variable instances' },
	{ id: 'export', label: 'Export' },
] as const

export type EditorTabId = (typeof EDITOR_TABS)[number]['id']

export const editorTabId = (id: EditorTabId) => `editor-tab-${id}`
export const editorTabPanelId = (id: EditorTabId) => `editor-panel-${id}`
