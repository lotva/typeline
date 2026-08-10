import type { ComponentChildren } from 'preact'

import { Signal, useComputed, useSignal } from '@preact/signals'
import { memo } from 'preact/compat'
import { useCallback, useEffect, useRef } from 'preact/hooks'

import type { LangNode, ScriptGroup } from '@/modules/corpus/types'

import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { Checkbox } from '@/common/ui/Checkbox'
import { Input } from '@/common/ui/Input'
import { isValidUnicodeRange } from '@/modules/root/lib/unicode-range'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { useFilterSelectionDrag } from '../lib/useFilterSelectionDrag'
import s from './Filters.module.css'

function PresetButton({
	presetId,
	label,
	description,
}: {
	presetId: string
	label: string
	description: string | null
}) {
	const onChange = useCallback(() => selectionStore.togglePreset(presetId), [presetId])
	const isActive = useComputed(() => selectionStore.activePresets.value.has(presetId))

	return (
		<label
			class={s.label}
			data-drag-key={presetId}
			data-drag-type="preset"
			title={description ?? undefined}
		>
			<Checkbox
				class={s.checkbox}
				checked={isActive}
				onChange={onChange}
			/>
			<span>{label}</span>
		</label>
	)
}

function LanguageItem({ language }: { language: LangNode }) {
	const isSelected = useComputed(() => selectionStore.selectedLanguages.value.has(language.id))
	const onChange = () => selectionStore.toggleLanguage(language.id)

	const population = useComputed(() => {
		if (language.population >= 1_000_000) {
			return `${Math.round(language.population / 1_000_000)} M`
		}

		if (language.population >= 1_000) {
			return `${Math.round(language.population / 1_000)} K`
		}

		if (language.population > 0) {
			return `${language.population}`
		}

		return ''
	})

	return (
		<li
			data-drag-key={language.id}
			data-drag-type="lang"
		>
			<label class={s.label}>
				<Checkbox
					class={s.checkbox}
					checked={isSelected}
					onChange={onChange}
				/>
				<span>
					{language.label}
					{population.value && <span class={s.note}> {population.value}</span>}
				</span>
			</label>
		</li>
	)
}

const LanguageGroup = memo(function LanguageGroup({
	group,
	searchQuery,
	expandedGroups,
	onToggleExpanded,
}: {
	group: ScriptGroup
	searchQuery: Signal<string>
	expandedGroups: Signal<Set<string>>
	onToggleExpanded: (presetId: string) => void
}) {
	const isExpanded = useComputed(() => {
		if (searchQuery.value.trim() !== '') return true
		if (group.showAll) return true
		return expandedGroups.value.has(group.presetId)
	})

	const visibleLanguages = useComputed(() => {
		const q = searchQuery.value.toLowerCase().trim()
		if (q) return group.allLangs.filter((l) => l.label.toLowerCase().includes(q))
		return isExpanded.value ? group.allLangs : group.topLangs
	})

	const hiddenCount = useComputed(() => group.allLangs.length - group.topLangs.length)

	if (visibleLanguages.value.length === 0) return null

	if (group.showAll) {
		return (
			<fieldset class={s.details}>
				<legend class={merge(s.summary, 'has-compensator')}>{group.presetId}</legend>
				<ul class={merge(s.group, s._sub)}>
					{visibleLanguages.value.map((lang) => (
						<LanguageItem
							key={lang.id}
							language={lang}
						/>
					))}
				</ul>
			</fieldset>
		)
	}

	return (
		<details
			class={s.details}
			open
		>
			<summary class={merge(s.summary, 'has-compensator')}>
				<span>{group.presetId}</span>
				<span
					class={s.chevron}
					aria-hidden="true"
				>
					›
				</span>
			</summary>

			<ul class={merge(s.group, s._sub)}>
				{visibleLanguages.value.map((lang) => (
					<LanguageItem
						key={lang.id}
						language={lang}
					/>
				))}
			</ul>

			{!searchQuery.value && hiddenCount.value > 0 && (
				<Button
					class={merge(s.action, 'mt-1g')}
					onClick={() => onToggleExpanded(group.presetId)}
					color="secondary"
				>
					{isExpanded.value ? 'Show less' : `Show ${hiddenCount.value} more`}
				</Button>
			)}
		</details>
	)
})

function SearchInput({ searchQuery }: { searchQuery: Signal<string> }) {
	return (
		<label class={s['search-label']}>
			<svg
				class={s.icon}
				width="16"
				height="16"
				viewBox="0 0 16 16"
				fill="none"
				aria-hidden="true"
			>
				<circle
					cx="6.5"
					cy="6.5"
					r="4.5"
					stroke="currentColor"
					stroke-width="2"
				/>
				<line
					x1="10"
					y1="10"
					x2="14.5"
					y2="14.5"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="square"
				/>
			</svg>

			<Input
				class={s.search}
				type="search"
				placeholder="Czech"
				aria-label="Languages"
				onInput={(e: Event) => {
					if (!(e.target instanceof HTMLInputElement)) return
					searchQuery.value = e.target.value
				}}
			/>
		</label>
	)
}

function UnicodeRangeInput() {
	const isInvalid = useSignal(false)

	const onInput = (e: Event) => {
		if (!(e.target instanceof HTMLInputElement)) return
		isInvalid.value = false
		selectionStore.setUnicodeRange(e.target.value)
	}

	const onBlur = (e: FocusEvent) => {
		if (!(e.target instanceof HTMLInputElement)) return
		isInvalid.value = !isValidUnicodeRange(e.target.value)
	}

	return (
		<fieldset class={s.fieldset}>
			<legend class={merge(s.legend, 'has-compensator')}>Unicodes</legend>

			<Input
				class="mt-1g"
				placeholder="U+410-451, abc"
				value={selectionStore.unicodeRange}
				aria-invalid={isInvalid.value || undefined}
				onInput={onInput}
				onBlur={onBlur}
			/>

			<Button
				class={merge(s.action, 'mt-0.25g')}
				color="secondary"
				onClick={() => {
					isInvalid.value = false
					selectionStore.reset()
				}}
			>
				Clear selection
			</Button>
		</fieldset>
	)
}

function LanguageList({
	isSearching,
	children,
}: {
	isSearching: Signal<boolean>
	children: ComponentChildren
}) {
	const ref = useRef<HTMLDivElement>(null)
	const naturalHeight = useRef<number>(0)

	useEffect(() => {
		const el = ref.current
		if (!el) return

		const ro = new ResizeObserver(([entry]) => {
			if (!isSearching.peek()) {
				naturalHeight.current = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height
			}
		})

		ro.observe(el)
		return () => ro.disconnect()
	}, [])

	const style = useComputed(() =>
		isSearching.value ? { minHeight: `${naturalHeight.current}px` } : {},
	)

	return (
		<div
			ref={ref}
			class={s.languages}
			style={style.value}
		>
			{children}
		</div>
	)
}

export function Filters() {
	const { onPointerDown } = useFilterSelectionDrag()

	const rootRef = useRef<HTMLElement>(null)

	const searchQuery = useSignal('')
	const expandedGroups = useSignal<Set<string>>(new Set())

	const toggleExpanded = useCallback((presetId: string) => {
		const next = new Set(expandedGroups.value)
		if (next.has(presetId)) {
			next.delete(presetId)
		} else {
			next.add(presetId)
		}
		expandedGroups.value = next
	}, [])

	useEffect(() => {
		const element = rootRef.current
		if (!element) return

		const update = () => {
			element.dataset.scrollTop = String(element.scrollTop <= 1)
			element.dataset.scrollBottom = String(
				element.scrollTop + element.clientHeight >= element.scrollHeight - 1,
			)
		}

		update()

		element.addEventListener('scroll', update, { passive: true })
		return () => element.removeEventListener('scroll', update)
	}, [])

	if (!workspaceStore.fontData.value) return null

	const isSearching = useComputed(() => searchQuery.value.trim() !== '')

	return (
		<search
			class={s.root}
			aria-labelledby="subset-controls"
			ref={rootRef}
			onPointerDown={onPointerDown}
		>
			<h2
				id="subset-controls"
				class="visually-hidden"
			>
				Subset controls
			</h2>

			<fieldset class={s.fieldset}>
				<legend class={merge(s.legend, 'has-compensator')}>Presets</legend>

				<div class={s.presets}>
					{workspaceStore.fontData.value.presets.map((preset) => (
						<PresetButton
							key={preset.id}
							presetId={preset.id}
							label={preset.label}
							description={preset.description}
						/>
					))}
				</div>
			</fieldset>

			<UnicodeRangeInput />

			<fieldset class={merge(s.fieldset, '-mbs-1g')}>
				<legend class={merge(s.legend, 'has-compensator')}>Languages</legend>

				<SearchInput searchQuery={searchQuery} />

				<LanguageList isSearching={isSearching}>
					{workspaceStore.fontData.value.scriptGroups.map((group) => (
						<LanguageGroup
							key={group.presetId}
							group={group}
							searchQuery={searchQuery}
							expandedGroups={expandedGroups}
							onToggleExpanded={toggleExpanded}
						/>
					))}
				</LanguageList>
			</fieldset>
		</search>
	)
}
