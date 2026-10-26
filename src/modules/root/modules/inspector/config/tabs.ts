const EDITOR_TABS = [
	{ id: 'subset', label: 'Characters' },
	{ id: 'layout-features', label: 'Layout features' },
	{ id: 'variable-axes', label: 'Variable axes' },
	{ id: 'export', label: 'Export' },
] as const

export type EditorTabId = (typeof EDITOR_TABS)[number]['id']

export type EditorTabAvailability = {
	isVariable: boolean
	hasLayoutFeatures: boolean
}

export function isTabAvailable(
	tab: EditorTabId,
	{ isVariable, hasLayoutFeatures }: EditorTabAvailability,
) {
	if (tab === 'variable-axes') return isVariable
	if (tab === 'layout-features') return hasLayoutFeatures
	return true
}

export function getTabsForFont(availability: EditorTabAvailability) {
	return EDITOR_TABS.filter((tab) => isTabAvailable(tab.id, availability))
}

export const getTabId = (id: EditorTabId) => `editor-tab-${id}`
export const getTabPanelId = (id: EditorTabId) => `editor-panel-${id}`
