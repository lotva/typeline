import { useSignal } from '@preact/signals'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'

import type { EditorTabId } from '../config/tabs'

export function useEditorTabs(isVariable: boolean) {
	const activeTab = useSignal<EditorTabId>('subset')
	const scrollPositions = useRef<Partial<Record<EditorTabId, number>>>({})
	const pendingScrollRestore = useRef(false)

	const selectTab = useCallback(
		(tab: EditorTabId) => {
			const previousTab = activeTab.peek()
			if (tab === previousTab) return
			scrollPositions.current[previousTab] = window.scrollY
			pendingScrollRestore.current = true
			activeTab.value = tab
			trackEvent('editor-tab-opened', { tab })
		},
		[activeTab],
	)

	const currentTab = activeTab.value

	useLayoutEffect(() => {
		if (!pendingScrollRestore.current) return
		pendingScrollRestore.current = false
		window.scrollTo(0, scrollPositions.current[currentTab] ?? 0)
	}, [currentTab])

	useEffect(
		function leaveVariableTabOnStaticFont() {
			if (!isVariable && currentTab === 'variable-instances') selectTab('subset')
		},
		[currentTab, isVariable, selectTab],
	)

	return { activeTab, selectTab }
}
