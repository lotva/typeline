import { useSignalEffect } from '@preact/signals'
import { useMemo, useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { previewFontFamily } from '@/modules/root/lib/usePreviewFontFace'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { handleGlyphPointerUp } from '../lib/selectionDom'
import { useGridLayout } from '../lib/useGridLayout'
import { useSelectionDrag } from '../lib/useSelectionDrag'
import s from './GlyphGrid.module.css'
import { GlyphSection } from './GlyphSection'

export function GlyphGrid({ class: className }: { class?: string }) {
	const glyphGroups = workspaceStore.fontData.value?.glyphGroups

	const active = selectionStore.activeCodePoints.peek()
	const excluded = selectionStore.excludedCodePoints.peek()

	const glyphOrder = useMemo(() => {
		const codePoints =
			glyphGroups?.flatMap((group) => group.glyphs.map((glyph) => glyph.codePoint)) ?? []

		const indexByCodePoint = new Map<number, number>()

		codePoints.forEach((codePoint, index) => {
			if (!indexByCodePoint.has(codePoint)) indexByCodePoint.set(codePoint, index)
		})

		return { codePoints, indexByCodePoint }
	}, [glyphGroups])

	const handlers = useSelectionDrag(glyphOrder)
	const rootRef = useRef<HTMLDivElement>(null)

	useGridLayout(rootRef, glyphGroups)

	useSignalEffect(() => {
		const root = rootRef.current
		if (!root) return

		const family = previewFontFamily.value
		if (family) root.style.setProperty('--glyph-font-family', family)
		else root.style.removeProperty('--glyph-font-family')
	})

	return (
		<div
			ref={rootRef}
			class={merge(s.root, className)}
			{...handlers}
			onPointerUp={handleGlyphPointerUp}
		>
			{glyphGroups?.map((group, index) => (
				<GlyphSection
					key={group.label}
					active={active}
					deferred={index > 0}
					excluded={excluded}
					group={group}
				/>
			))}
		</div>
	)
}
