import { useComputed, useSignalEffect } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

import type { DisplayGlyph, GlyphGroup } from '@/modules/corpus'

import { merge } from '@/common/lib/merge'

import { selectionStore, workspaceStore } from '../../../model/workspace'
import { useSelectionDrag } from '../lib/useSelectionDrag'
import s from './GlyphGrid.module.css'

function GlyphCell({ glyph }: { glyph: DisplayGlyph }) {
	const isActive = useComputed(() => selectionStore.activeCodePoints.value.has(glyph.codePoint))
	const isExcluded = useComputed(() => selectionStore.excludedCodePoints.value.has(glyph.codePoint))

	const className = useComputed(() =>
		merge(s.cell, isActive.value && '_highlighted', isExcluded.value && '_excluded'),
	)
	const title = useComputed(
		() =>
			`${glyph.unicode} ${glyph.subCategory ?? glyph.category ?? ''}${isExcluded.value ? ', excluded via Exclude unicodes' : ''}`,
	)

	return (
		<button
			type="button"
			class={className}
			title={title}
			data-cp={glyph.codePoint}
			aria-pressed={isActive}
			onPointerUp={(event) => {
				if (event.pointerType !== 'touch') return

				selectionStore.toggleCodePointsBatch(new Set([glyph.codePoint]), !isActive.peek())
			}}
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
	const handlers = useSelectionDrag()

	const rootRef = useRef<HTMLDivElement>(null)
	const currentFontRef = useRef<FontFace | null>(null)
	const fontVersionRef = useRef(0)

	useSignalEffect(() => {
		const url = workspaceStore.fontUrl.value
		if (!url) return

		let canceled = false
		const font = new FontFace(`UploadedFont-${++fontVersionRef.current}`, `url(${url})`)

		void font
			.load()
			.then(() => {
				if (canceled || !rootRef.current) return

				document.fonts.add(font)
				rootRef.current.style.setProperty('--glyph-font-family', font.family)

				if (currentFontRef.current) document.fonts.delete(currentFontRef.current)
				currentFontRef.current = font
			})
			.catch((error) => {
				if (!canceled) console.error('Display font loading failed:', error)
			})

		return () => {
			canceled = true
		}
	})

	useEffect(
		() => () => {
			if (currentFontRef.current) document.fonts.delete(currentFontRef.current)
		},
		[],
	)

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
