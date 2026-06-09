import { useSignalEffect } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import type { DisplayGlyph, GlyphGroup } from '@/modules/corpus'

import { merge } from '@/common/lib/merge'

import { selectionStore, workspaceStore } from '../../../model/workspace'
import { useGlyphSelectionDrag } from '../lib/useSelectionDrag'
import s from './GlyphGrid.module.css'

function GlyphCell({ glyph }: { glyph: DisplayGlyph }) {
	const inSubset = selectionStore.activeCodePoints.value.has(glyph.codePoint)

	return (
		<button
			type="button"
			class={s.cell}
			title={`${glyph.unicode} ${glyph.subCategory ?? glyph.category ?? ''}`}
			data-cp={glyph.codePoint}
			aria-pressed={inSubset}
		>
			<span class={s.char}>{glyph.char}</span>
			<span class={s.code}>{glyph.unicode.slice(2)}</span>
		</button>
	)
}

function GlyphSection({ group }: { group: GlyphGroup }) {
	return (
		<section class={s.section}>
			<h3 class={s.heading}>
				<span>{group.label}</span>
				<span class={s.count}>{group.glyphs.length}</span>
			</h3>

			<div class={s.grid}>
				{group.glyphs.map((glyph) => (
					<GlyphCell
						key={glyph.codePoint}
						glyph={glyph}
					/>
				))}
			</div>
		</section>
	)
}

export function GlyphGrid({ class: className }: { class?: string }) {
	const fontData = workspaceStore.fontData.value
	const rootRef = useRef<HTMLDivElement>(null)

	const { handlePointerDown, handleKeyDown } = useGlyphSelectionDrag()

	useSignalEffect(() => {
		const data = workspaceStore.fontData.value

		if (data) {
			requestIdleCallback(
				() => {
					requestAnimationFrame(() => {
						rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
					})
				},
				{ timeout: 100 },
			)
		}
	})

	useEffect(() => {
		const url = workspaceStore.fontUrl.value

		if (!url) return

		const font = new FontFace('UploadedFont', `url(${url})`)

		document.fonts.add(font)

		return () => {
			document.fonts.delete(font)
			URL.revokeObjectURL(url)
		}
		// oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
	}, [workspaceStore.fontUrl.value])

	if (!fontData) return null

	return (
		<div
			ref={rootRef}
			class={merge(s.root, className)}
			onPointerDown={handlePointerDown}
			onKeyDown={handleKeyDown}
		>
			{fontData.glyphGroups.map((group) => (
				<GlyphSection
					key={group.label}
					group={group}
				/>
			))}
		</div>
	)
}
