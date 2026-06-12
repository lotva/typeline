import type { LangNode, ScriptTreeNode } from '@/modules/corpus/types'

import { merge } from '@/common/lib/merge'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import { useFilterSelectionDrag } from '../lib/useFilterSelectionDrag'
import s from './Filters.module.css'

export function Filters() {
	const { onPointerDown } = useFilterSelectionDrag()
	const fontData = workspaceStore.fontData.value

	if (!fontData) return null

	return (
		<div
			class="flex flex-col w-15g"
			onPointerDown={onPointerDown}
		>
			<h3 class="visually-hidden">Languages & Scripts</h3>

			{fontData.scriptTree.map((script) => (
				<ScriptGroup
					key={script.scriptKey}
					script={script}
				/>
			))}
		</div>
	)
}

function ScriptGroup({ script }: { script: ScriptTreeNode }) {
	const selectedLanguages = selectionStore.selectedLanguages.value

	const selectedCount = script.languages.filter((lang) => selectedLanguages.has(lang.key)).length

	const total = script.languages.length
	const isAllSelected = selectedCount === total && total > 0
	const isIndeterminate = selectedCount > 0 && selectedCount < total

	return (
		<details
			class={s.group}
			open
		>
			<summary class={s.summary}>
				<label class={s.label}>
					<input
						class={s.checkbox}
						type="checkbox"
						checked={isAllSelected}
						ref={(el) => {
							if (el) el.indeterminate = isIndeterminate
						}}
						onChange={() => selectionStore.toggleScript(script.scriptKey)}
						onClick={(e) => e.stopPropagation()}
					/>

					<span>{script.label}</span>
				</label>

				<span class={s.chevron}>›</span>
			</summary>

			<ul class={merge(s.group, s._sub)}>
				{script.languages.map((lang) => (
					<LanguageItem
						key={lang.key}
						language={lang}
					/>
				))}
			</ul>
		</details>
	)
}

function LanguageItem({ language }: { language: LangNode }) {
	const isSelected = selectionStore.selectedLanguages.value.has(language.key)

	return (
		<li
			data-drag-key={language.key}
			data-drag-type="lang"
		>
			<label class={s.label}>
				<input
					class={s.checkbox}
					type="checkbox"
					checked={isSelected}
					onChange={() => selectionStore.toggleLanguage(language.key)}
				/>

				<span>
					{language.label}

					{!language.supported && (
						<span
							class={s.note}
							title="Partial coverage"
						>
							{' '}
							{Math.round(language.coverage * 100)}%
						</span>
					)}
				</span>
			</label>
		</li>
	)
}
