import type { RefObject } from 'preact'

import { useLayoutEffect } from 'preact/hooks'

import type { GlyphGroup } from '@/modules/corpus'

import { MIN_TRACK_TO_GUTTER_RATIO } from '../config/constants'
import { bindGlyphSelection } from './selectionDom'

function updateGlyphColumns(grid: HTMLElement, root: HTMLElement, width = grid.clientWidth) {
	if (width <= 0) return

	const gutter = Number.parseFloat(getComputedStyle(grid).columnGap)
	if (!Number.isFinite(gutter) || gutter <= 0) return

	const minTrack = Math.min(width, gutter * MIN_TRACK_TO_GUTTER_RATIO)
	const columns = Math.max(1, Math.floor((width + gutter) / (minTrack + gutter)))
	root.style.setProperty('--glyph-cols', String(columns))
}

export function useGridLayout(
	rootRef: RefObject<HTMLDivElement | null>,
	glyphGroups: GlyphGroup[] | undefined,
) {
	useLayoutEffect(() => {
		const root = rootRef.current
		if (!root) return

		const grid = root.querySelector<HTMLElement>('[data-glyph-grid]')
		const stopSelectionSync = bindGlyphSelection(root)
		if (!grid) return stopSelectionSync

		const observer = new ResizeObserver((entries) => {
			const width = entries[0]?.contentRect.width
			if (width !== undefined) updateGlyphColumns(grid, root, width)
		})

		updateGlyphColumns(grid, root)
		observer.observe(grid)

		return () => {
			observer.disconnect()
			stopSelectionSync()
		}
	}, [glyphGroups, rootRef])
}
