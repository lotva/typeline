import { effect } from '@preact/signals'

import { trackEvent } from '@/common/lib/analytics'
import { selectionStore } from '@/modules/root/model/workspace'

import { EXCLUDED_CLASS, EXCLUDED_TITLE_SUFFIX, HIGHLIGHTED_CLASS } from '../config/constants'

function indexGlyphCells(root: ParentNode) {
	const cells = new Map<number, HTMLElement>()

	for (const cell of root.querySelectorAll<HTMLElement>('[data-cp]')) {
		const codePoint = Number(cell.dataset.cp)
		if (Number.isInteger(codePoint)) cells.set(codePoint, cell)
	}

	return cells
}

function syncSetMembership(
	cells: ReadonlyMap<number, HTMLElement>,
	previous: ReadonlySet<number>,
	next: ReadonlySet<number>,
	apply: (cell: HTMLElement, enabled: boolean) => void,
) {
	for (const codePoint of next) {
		if (previous.has(codePoint)) continue

		const cell = cells.get(codePoint)
		if (cell) apply(cell, true)
	}

	for (const codePoint of previous) {
		if (next.has(codePoint)) continue

		const cell = cells.get(codePoint)
		if (cell) apply(cell, false)
	}
}

function setHighlight(cell: HTMLElement, enabled: boolean) {
	cell.classList.toggle(HIGHLIGHTED_CLASS, enabled)
	cell.setAttribute('aria-pressed', String(enabled))
}

function setExcluded(cell: HTMLElement, enabled: boolean) {
	cell.classList.toggle(EXCLUDED_CLASS, enabled)

	const title = cell.title
	const hasSuffix = title.endsWith(EXCLUDED_TITLE_SUFFIX)
	if (enabled && !hasSuffix) cell.title = `${title}${EXCLUDED_TITLE_SUFFIX}`
	if (!enabled && hasSuffix) cell.title = title.slice(0, -EXCLUDED_TITLE_SUFFIX.length)
}

export function bindGlyphSelection(root: ParentNode) {
	const cells = indexGlyphCells(root)

	let previousActive = selectionStore.activeCodePoints.peek()
	let previousExcluded = selectionStore.excludedCodePoints.peek()

	return effect(() => {
		const active = selectionStore.activeCodePoints.value
		const excluded = selectionStore.excludedCodePoints.value

		if (previousActive !== active) {
			syncSetMembership(cells, previousActive, active, setHighlight)
			previousActive = active
		}

		if (previousExcluded !== excluded) {
			syncSetMembership(cells, previousExcluded, excluded, setExcluded)
			previousExcluded = excluded
		}
	})
}

export function handleGlyphPointerUp(event: PointerEvent) {
	if (event.pointerType !== 'touch') return

	const target = event.target
	if (!(target instanceof Element)) return

	const cell = target.closest<HTMLElement>('[data-cp]')
	if (!cell) return

	const codePoint = Number(cell.dataset.cp)
	if (!Number.isInteger(codePoint)) return

	const isActive = selectionStore.activeCodePoints.peek().has(codePoint)
	const selected = !isActive

	selectionStore.toggleCodePointsBatch(new Set([codePoint]), selected)
	trackEvent('glyph-selection-changed', { characters: 1, selected })
}
