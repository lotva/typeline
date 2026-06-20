import { useComputed, useSignalEffect } from '@preact/signals'
import { useRef } from 'preact/hooks'

import type { DisplayGlyph, GlyphGroup } from '@/modules/corpus'

import { merge } from '@/common/lib/merge'

import { selectionStore, workspaceStore } from '../../../model/workspace'
import { useSelectionDrag } from '../lib/useSelectionDrag'
import s from './GlyphGrid.module.css'

function GlyphCell({ glyph }: { glyph: DisplayGlyph }) {
	const isActive = useComputed(() => selectionStore.activeCodePoints.value.has(glyph.codePoint))
	const className = useComputed(() => merge(s.cell, isActive.value && '_highlighted'))

	return (
		<button
			type="button"
			class={className}
			title={`${glyph.unicode} ${glyph.subCategory ?? glyph.category ?? ''}`}
			data-cp={glyph.codePoint}
			aria-pressed={isActive}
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
	const rootRef = useRef<HTMLDivElement>(null)
	const handlers = useSelectionDrag()

	useSignalEffect(() => {
		const data = workspaceStore.fontData.value
		if (!data) return

		let cancelled = false

		const id = requestIdleCallback(
			() => {
				if (!cancelled) {
					requestAnimationFrame(() => {
						rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
					})
				}
			},
			{ timeout: 100 },
		)

		return () => {
			cancelled = true
			cancelIdleCallback(id)
		}
	})

	useSignalEffect(() => {
		const url = workspaceStore.fontUrl.value
		if (!url) return

		const font = new FontFace('UploadedFont', `url(${url})`)
		document.fonts.add(font)

		return () => {
			document.fonts.delete(font)
			URL.revokeObjectURL(url)
		}
	})

	return (
		<div
			ref={rootRef}
			class={merge(s.root, className)}
			{...handlers}
		>
			{workspaceStore.fontData.value?.glyphGroups.map((group) => (
				<GlyphSection
					key={group.label}
					group={group}
				/>
			))}
		</div>
	)
}
