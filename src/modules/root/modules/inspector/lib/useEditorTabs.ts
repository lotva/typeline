import { useSignal } from '@preact/signals'
import { useCallback, useLayoutEffect, useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'

import { isTabAvailable, type EditorTabAvailability, type EditorTabId } from '../config/tabs'

export function useEditorTabs({ isVariable, hasLayoutFeatures }: EditorTabAvailability) {
	const activeTab = useSignal<EditorTabId>('subset')
	const scrollPositions = useRef<Partial<Record<EditorTabId, number>>>({})
	const pendingScrollRestore = useRef(false)

	const selectTab = useCallback(
		(tab: EditorTabId) => {
			if (!isTabAvailable(tab, { hasLayoutFeatures, isVariable })) return

			const previousTab = activeTab.peek()
			if (tab === previousTab) return
			scrollPositions.current[previousTab] = window.scrollY
			pendingScrollRestore.current = true
			activeTab.value = tab
			trackEvent('editor-tab-opened', { tab })
		},
		[activeTab, hasLayoutFeatures, isVariable],
	)

	const currentTab = activeTab.value

	useLayoutEffect(() => {
		if (!pendingScrollRestore.current) return
		pendingScrollRestore.current = false
		window.scrollTo(0, scrollPositions.current[currentTab] ?? 0)
	}, [currentTab])

	useLayoutEffect(
		function leaveUnavailableTab() {
			if (!isTabAvailable(currentTab, { hasLayoutFeatures, isVariable })) selectTab('subset')
		},
		[currentTab, hasLayoutFeatures, isVariable, selectTab],
	)

	return { activeTab, selectTab }
}
