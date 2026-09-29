import { merge } from '@/common/lib/merge'
import { selectionStore, workspaceStore } from '@/modules/root/model/workspace'
import { EditorWorkspace, type EditorTabId } from '@/modules/root/modules/inspector'
import { EXCLUDE_UNICODES_INPUT_ID } from '@/modules/root/modules/subsetter'

import { serializeUnicodeRange } from '../../../lib/unicode-range'
import { createFontFace, createPyftsubsetCommand, uniqueFeatureTags } from '../lib/export-code'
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

	const features = uniqueFeatureTags(meta).map((tag) => ({ id: tag, label: tag }))

	return (
		<div class={s.summary}>
			<SummarySection
				editTab="subset"
				label="Characters"
				onEdit={onEdit}
				values={subset}
			/>
			<SummarySection
				columns={features.length >= 6 ? 3 : 1}
				editTab="layout-features"
				label="Layout features"
				onEdit={onEdit}
				values={features}
			/>
			{meta.isVariable && (
				<SummarySection
					editTab="variable-instances"
					label="Variable axes"
					onEdit={onEdit}
					values={[{ id: 'full-axis-ranges', label: 'Full axis ranges' }]}
				/>
			)}
		</div>
	)
}

function ExportContent({ onOpenExcludeUnicodes }: { onOpenExcludeUnicodes: () => void }) {
	const meta = workspaceStore.fontMeta.value
	const fontUrl = workspaceStore.fontUrl.value
	if (!meta || !fontUrl) return null

	const codePoints = selectionStore.activeCodePoints.value
	const fontName = workspaceStore.fontName.value
	const sourceName = workspaceStore.sourceName.value
	if (codePoints.size === 0) {
		return (
			<section class={s.empty}>
				<h2 class={s.title}>No characters selected</h2>
				<p class={s.description}>Select at least one character to generate export snippets.</p>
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
				snippet="font-face"
				title="Web font CSS"
			>
				{createFontFace({ codePoints, fontName, meta })}
			</CodeBlock>

			<MetricsAdjust
				fontUrl={fontUrl}
				meta={meta}
			/>

			<CodeBlock
				language="powershell"
				snippet="fonttools"
				title="Reproduce with FontTools CLI"
			>
				{createPyftsubsetCommand({ codePoints, fontName, meta, sourceName })}
			</CodeBlock>
			{codePoints.size > 0 && (
				<CodeBlock
					language="css"
					snippet="unicode-range"
					title="Unicode range"
				>
					{serializeUnicodeRange(codePoints)}
				</CodeBlock>
			)}
		</div>
	)
}

export function ExportView({
	onOpenExcludeUnicodes,
	onTabChange,
}: {
	onOpenExcludeUnicodes: () => void
	onTabChange: (tab: EditorTabId) => void
}) {
	return (
		<EditorWorkspace>
			<EditorWorkspace.Sidebar>
				<ExportSummary onEdit={onTabChange} />
			</EditorWorkspace.Sidebar>
			<EditorWorkspace.Content>
				<ExportContent onOpenExcludeUnicodes={onOpenExcludeUnicodes} />
			</EditorWorkspace.Content>
		</EditorWorkspace>
	)
}
