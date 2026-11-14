import type { DisplayGlyph, GlyphGroup } from '@/modules/corpus'

import { merge } from '@/common/lib/merge'

import { EXCLUDED_CLASS, EXCLUDED_TITLE_SUFFIX, HIGHLIGHTED_CLASS } from '../config/constants'
import s from './GlyphGrid.module.css'

interface GlyphSectionProps {
	active: ReadonlySet<number>
	deferred: boolean
	excluded: ReadonlySet<number>
	group: GlyphGroup
}

function glyphLabel(glyph: DisplayGlyph) {
	return `${glyph.unicode} ${glyph.subCategory ?? glyph.category ?? ''}`
}

function glyphTitle(label: string, excluded: boolean) {
	return excluded ? `${label}${EXCLUDED_TITLE_SUFFIX}` : label
}

export function GlyphSection({ active, deferred, excluded, group }: GlyphSectionProps) {
	return (
		<section
			class={merge(s.section, deferred && s['_is-deferred'])}
			style={deferred ? { '--glyph-count': String(group.glyphs.length) } : undefined}
		>
			<h2 class={s.heading}>
				<span>{group.label}</span>
				<span class={s.count}>{group.glyphs.length}</span>
			</h2>

			<div
				class={s.grid}
				data-glyph-grid={deferred ? undefined : ''}
			>
				{group.glyphs.map((glyph) => {
					const isActive = active.has(glyph.codePoint)
					const isExcluded = excluded.has(glyph.codePoint)

					return (
						<button
							key={glyph.codePoint}
							type="button"
							class={merge(s.cell, isActive && HIGHLIGHTED_CLASS, isExcluded && EXCLUDED_CLASS)}
							title={glyphTitle(glyphLabel(glyph), isExcluded)}
							data-cp={glyph.codePoint}
							aria-pressed={isActive}
						>
							<span class={s.char}>{glyph.char}</span>
							<span class={s.code}>{glyph.unicode.slice(2)}</span>
						</button>
					)
				})}
			</div>
		</section>
	)
}
