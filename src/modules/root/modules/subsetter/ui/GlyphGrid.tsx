import { useComputed, useSignalEffect } from '@preact/signals'
import { useMemo, useRef } from 'preact/hooks'

import type { DisplayGlyph, GlyphGroup } from '@/modules/corpus'

import { merge } from '@/common/lib/merge'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { previewFontFamily } from '../../../lib/usePreviewFontFace'
import { useSelectionDrag } from '../lib/useSelectionDrag'
import s from './GlyphGrid.module.css'

function GlyphCell({ glyph }: { glyph: DisplayGlyph }) {
	const isActive = useComputed(() => selectionStore.activeCodePoints.value.has(glyph.codePoint))
	const isExcluded = useComputed(() => selectionStore.excludedCodePoints.value.has(glyph.codePoint))

	const className = useComputed(() =>
		merge(s.cell, isActive.value && '_is-highlighted', isExcluded.value && '_is-excluded'),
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
			<h2 class={s.heading}>
				<span>{group.label}</span>
				<span class={s.count}>{group.glyphs.length}</span>
			</h2>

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
	const glyphGroups = workspaceStore.fontData.value?.glyphGroups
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
		>
			{glyphGroups?.map((group) => (
				<GlyphSection
					key={group.label}
					group={group}
				/>
			))}
		</div>
	)
}
