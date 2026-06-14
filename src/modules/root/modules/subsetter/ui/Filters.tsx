import { Signal, useComputed, useSignal } from '@preact/signals'
import { memo } from 'preact/compat'
import { useCallback } from 'preact/hooks'

import type { LangNode, ScriptGroup } from '@/modules/corpus/types'

import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { Input } from '@/common/ui/Input'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { useFilterSelectionDrag } from '../lib/useFilterSelectionDrag'
import s from './Filters.module.css'

function PresetButton({ presetId, label }: { presetId: string; label: string }) {
	const onClick = useCallback(() => selectionStore.togglePreset(presetId), [presetId])

	const isActive = useComputed(() => selectionStore.activePresets.value.has(presetId))

	return (
		<button
			type="button"
			class={s.preset}
			aria-pressed={isActive}
			onClick={onClick}
		>
			{label}
		</button>
	)
}

function LanguageItem({ lang }: { lang: LangNode }) {
	const isSelected = useComputed(() => selectionStore.selectedLanguages.value.has(lang.id))
	const onChange = () => selectionStore.toggleLanguage(lang.id)

	return (
		<li
			data-drag-key={lang.id}
			data-drag-type="lang"
		>
			<label class={s.label}>
				<input
					class={s.checkbox}
					type="checkbox"
					checked={isSelected}
					onChange={onChange}
				/>
				<span class={s.langName}>{lang.label}</span>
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
		return expandedGroups.value.has(group.presetId)
	})

	const visibleLangs = useComputed(() => {
		const q = searchQuery.value.toLowerCase().trim()
		if (q) return group.allLangs.filter((l) => l.label.toLowerCase().includes(q))
		return isExpanded.value ? group.allLangs : group.topLangs
	})

	if (visibleLangs.value.length === 0) return null

	const hiddenCount = group.allLangs.length - group.topLangs.length

	return (
		<details
			class={s.details}
			open
		>
			<summary class={s.summary}>
				<span class={s.groupTitle}>{group.presetId}</span>
				<span class={merge(s.groupCount, s.chevron)}>›</span>
			</summary>

			<ul class={merge(s.group, s._sub)}>
				{visibleLangs.value.map((lang) => (
					<LanguageItem
						key={lang.id}
						lang={lang}
					/>
				))}
			</ul>

			{!searchQuery.value && hiddenCount > 0 && (
				<Button
					class={merge(s.action, 'mt-1g')}
					onClick={() => onToggleExpanded(group.presetId)}
					color="secondary"
				>
					{isExpanded.value ? 'Show less' : `Show ${hiddenCount} more`}
				</Button>
			)}
		</details>
	)
})

function SearchInput({ searchQuery }: { searchQuery: Signal<string> }) {
	return (
		<Input
			class={s.search}
			type="search"
			placeholder="Czech"
			onInput={(e: Event) => {
				if (!(e.target instanceof HTMLInputElement)) return
				searchQuery.value = e.target.value
			}}
		/>
	)
}

export function Filters() {
	const { onPointerDown } = useFilterSelectionDrag()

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

	if (!workspaceStore.fontData.value) return null

	return (
		<search class={s.root}>
			<h2 class="visually-hidden">Languages & Scripts</h2>

			<h3 class={s.heading}>Presets</h3>

			<div class={s.presets}>
				{workspaceStore.fontData.value.presets.map((preset) => (
					<PresetButton
						key={preset.id}
						presetId={preset.id}
						label={preset.label}
					/>
				))}
			</div>

			<h3 class={merge(s.heading, 'mt-2g')}>Languages</h3>

			<SearchInput searchQuery={searchQuery} />
			<Button
				class={merge(s.action, 'mt-0.25g')}
				color="secondary"
				onClick={() => selectionStore.reset()}
			>
				Clear selection
			</Button>

			<div
				class={s.languages}
				onPointerDown={onPointerDown}
			>
				{workspaceStore.fontData.value.scriptGroups.map((group) => (
					<LanguageGroup
						key={group.presetId}
						group={group}
						searchQuery={searchQuery}
						expandedGroups={expandedGroups}
						onToggleExpanded={toggleExpanded}
					/>
				))}
			</div>
		</search>
	)
}
