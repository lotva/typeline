import { useComputed } from '@preact/signals'

import type { EditorTabId } from '@/modules/root/modules/inspector'

import { trackEvent, trackFailure } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'
import { Button } from '@/common/ui/Button'
import { sortLayoutFeatures } from '@/modules/engine'
import { previewFontFamily } from '@/modules/root/lib/usePreviewFontFace'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'
import { EXCLUDE_UNICODES_INPUT_ID } from '@/modules/root/modules/subsetter/index.ui'
import { formatAxisSelection } from '@/modules/root/modules/variable-axes'
import { EditorWorkspace } from '@/modules/root/ui/EditorWorkspace'

import { serializeUnicodeRange } from '../../../lib/unicode-range'
import { createFontFace, createPyftsubsetCommand } from '../lib/export-code'
import { MetricsAdjust } from '../metrics-adjust/MetricsAdjust'
import { CodeBlock } from './CodeBlock'
import s from './ExportView.module.css'

interface SummaryValue {
	id: string
	label: string
}

function SummarySection({
	columns = 1,
	editTab,
	label,
	onEdit,
	values,
}: {
	columns?: 1 | 3
	editTab: EditorTabId
	label: string
	onEdit: (tab: EditorTabId) => void
	values: SummaryValue[]
}) {
	return (
		<section class={merge(s.card, 'clickable-area')}>
			<header class={s['card-header']}>
				<h2 class={s.legend}>{label}</h2>

				<button
					class={merge(s.edit, 'clickable-area-trigger')}
					type="button"
					aria-label={`Edit ${label}`}
					onClick={() => onEdit(editTab)}
				>
					<span
						class="i-ph-pencil-simple-bold"
						aria-hidden="true"
					/>
				</button>
			</header>
			<ul
				class={s.values}
				data-columns={columns}
				style={
					columns > 1 ? { '--rows': Math.ceil(Math.max(values.length, 1) / columns) } : undefined
				}
			>
				{values.length > 0 ? (
					values.map((value) => (
						<li
							key={value.id}
							class={s.item}
						>
							{value.label}
						</li>
					))
				) : (
					<li class={s.item}>None</li>
				)}
			</ul>
		</section>
	)
}

function ExportSummary({ onEdit }: { onEdit: (tab: EditorTabId) => void }) {
	const summary = useComputed(() => {
		const data = workspaceStore.fontData.value
		const meta = workspaceStore.fontMeta.value
		const settings = selectionStore.settings.value
		if (!data || !meta || !settings) return null

		const presetsById = new Map(data.presets.map((preset) => [preset.id, preset]))
		const languagesById = new Map(
			data.scriptGroups.flatMap((group) =>
				group.allLangs.map((language) => [language.id, language] as const),
			),
		)
		const selectedPresetIds = settings.selectedPresets.filter((id) => presetsById.has(id))
		const selectedLanguageIds = settings.selectedLanguages.filter((id) => languagesById.has(id))
		const covered = new Set<number>()

		for (const id of selectedPresetIds) {
			for (const codePoint of presetsById.get(id)!.codePoints) covered.add(codePoint)
		}
		for (const id of selectedLanguageIds) {
			for (const codePoint of languagesById.get(id)!.subsetCPs) covered.add(codePoint)
		}

		const customCount = [...selectionStore.activeCodePoints.value].filter(
			(codePoint) => !covered.has(codePoint),
		).length

		const subset: SummaryValue[] = [
			...selectedPresetIds.map((id) => ({ id: `preset:${id}`, label: presetsById.get(id)!.label })),
			...selectedLanguageIds.map((id) => ({
				id: `language:${id}`,
				label: languagesById.get(id)!.label,
			})),
		]
		if (customCount > 0) {
			const prefix = subset.length > 0 ? 'and ' : ''
			subset.push({
				id: 'custom',
				label: `${prefix}${customCount} custom ${customCount === 1 ? 'character' : 'characters'}`,
			})
		}

		const selectedFeatures = workspaceStore.layoutFeatures.selected.value
		const features = sortLayoutFeatures(meta.layoutFeatures)
			.filter((feature) => selectedFeatures.has(feature.tag))
			.map(({ tag }) => ({ id: tag, label: tag }))

		const axisSelections = workspaceStore.variation.selections.value
		const axes = meta.variableAxes.flatMap((axis) => {
			const selected = axisSelections[axis.tag]
			if (!selected) return []
			return [{ id: axis.tag, label: formatAxisSelection(axis, selected) }]
		})

		return { axes, features, isVariable: meta.isVariable, subset }
	})
	const values = summary.value
	if (!values) return null

	return (
		<div class={s.summary}>
			<SummarySection
				editTab="subset"
				label="Characters"
				onEdit={onEdit}
				values={values.subset}
			/>
			{values.features.length > 0 && (
				<SummarySection
					columns={values.features.length >= 6 ? 3 : 1}
					editTab="layout-features"
					label="Layout features"
					onEdit={onEdit}
					values={values.features}
				/>
			)}
			{values.isVariable && (
				<SummarySection
					editTab="variable-axes"
					label="Variable axes"
					onEdit={onEdit}
					values={values.axes}
				/>
			)}
		</div>
	)
}

function ExportContent({
	onOpenCharacters,
	onOpenExcludeUnicodes,
}: {
	onOpenCharacters: () => void
	onOpenExcludeUnicodes: () => void
}) {
	const meta = workspaceStore.fontMeta.value
	if (!meta) return null

	const codePoints = selectionStore.activeCodePoints.value
	const fontName = workspaceStore.fontName.value
	const sourceName = workspaceStore.sourceName.value
	const variationAxes = workspaceStore.variation.subsetAxes.value
	const selectedFeatures = workspaceStore.layoutFeatures.selected.value
	if (codePoints.size === 0) {
		return (
			<section class={s.empty}>
				<h2 class={s.title}>No characters selected</h2>
				<p class={s.description}>Select at least one character to generate export snippets.</p>

				<Button
					class={s.action}
					color="secondary"
					onClick={onOpenCharacters}
				>
					Choose characters
				</Button>
			</section>
		)
	}

	return (
		<div class={s.blocks}>
			<CodeBlock
				footer={
					<small class={merge(s.hint, 'clickable-area')}>
						Splitting a font into multiple files?{' '}
						<a
							class={merge(s['hint-link'], 'clickable-area-trigger')}
							href={`#${EXCLUDE_UNICODES_INPUT_ID}`}
							onClick={(event) => {
								event.preventDefault()
								event.currentTarget.blur()
								onOpenExcludeUnicodes()
							}}
						>
							Use Exclude unicodes
						</a>{' '}
						to prevent overlap
					</small>
				}
				language="css"
				title="Web font CSS"
				onCopy={() => trackEvent('export-snippet-copied', { snippet: 'font-face' })}
				onCopyError={(error) =>
					trackFailure('export-copy', error, {
						operation: 'export-copy',
						snippet: 'font-face',
						stage: 'clipboard-write',
					})
				}
			>
				{createFontFace({ codePoints, fontName, meta, variationAxes })}
			</CodeBlock>

			<MetricsAdjust
				fontFamily={previewFontFamily.value}
				meta={meta}
				variationAxes={variationAxes}
			/>

			<CodeBlock
				language="powershell"
				title="Reproduce with FontTools CLI"
				onCopy={() => trackEvent('export-snippet-copied', { snippet: 'fonttools' })}
				onCopyError={(error) =>
					trackFailure('export-copy', error, {
						operation: 'export-copy',
						snippet: 'fonttools',
						stage: 'clipboard-write',
					})
				}
			>
				{createPyftsubsetCommand({
					codePoints,
					fontName,
					meta,
					selectedFeatures,
					sourceName,
					variationAxes,
				})}
			</CodeBlock>

			{codePoints.size > 0 && (
				<CodeBlock
					language="css"
					title="Unicode range"
					onCopy={() => trackEvent('export-snippet-copied', { snippet: 'unicode-range' })}
					onCopyError={(error) =>
						trackFailure('export-copy', error, {
							operation: 'export-copy',
							snippet: 'unicode-range',
							stage: 'clipboard-write',
						})
					}
				>
					{serializeUnicodeRange(codePoints)}
				</CodeBlock>
			)}
		</div>
	)
}

export function ExportView({
	onOpenCharacters,
	onOpenExcludeUnicodes,
	onTabChange,
}: {
	onOpenCharacters: () => void
	onOpenExcludeUnicodes: () => void
	onTabChange: (tab: EditorTabId) => void
}) {
	return (
		<EditorWorkspace>
			<EditorWorkspace.Sidebar class={s.sidebar}>
				<ExportSummary onEdit={onTabChange} />
			</EditorWorkspace.Sidebar>
			<EditorWorkspace.Content>
				<ExportContent
					onOpenCharacters={onOpenCharacters}
					onOpenExcludeUnicodes={onOpenExcludeUnicodes}
				/>
			</EditorWorkspace.Content>
		</EditorWorkspace>
	)
}
