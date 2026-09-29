export const EDITOR_TABS = [
	{ id: 'subset', label: 'Characters' },
	{ id: 'layout-features', label: 'Layout features' },
	{ id: 'variable-instances', label: 'Variable axes' },
	{ id: 'export', label: 'Export' },
] as const

export type EditorTabId = (typeof EDITOR_TABS)[number]['id']

export function getTabsForFont(isVariable: boolean) {
	return EDITOR_TABS.filter((tab) => tab.id !== 'variable-instances' || isVariable)
}

export const getTabId = (id: EditorTabId) => `editor-tab-${id}`
export const getTabPanelId = (id: EditorTabId) => `editor-panel-${id}`
