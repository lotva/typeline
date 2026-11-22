import { useComputed, type ReadonlySignal } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { merge } from '@/common/lib/merge'
import { Crossfade } from '@/common/ui/Crossfade'
import { formatFilesize } from '@/modules/root/lib/format'
import { generatorStore, selectionStore, workspaceStore } from '@/modules/root/model/workspace'
import { retainedAxisRangePercent } from '@/modules/root/modules/variable-axes'

import s from './Stats.module.css'

function plural(count: number, singular: string) {
	return count === 1 ? singular : `${singular}s`
}

export function Stats({ isGeneratingDelayed }: { isGeneratingDelayed: ReadonlySignal<boolean> }) {
	const stats = useComputed(() => {
		const info = workspaceStore.fontMeta.value
		const data = workspaceStore.fontData.value
		if (!info || !data) return null

		const totalChars = info.codePoints.length
		const selectedChars = selectionStore.activeCodePoints.value.size

		const totalFeatures = info.layoutFeatures.length
		const activeFeatures = workspaceStore.layoutFeatures.selected.value.size

		const variablePercent = info.isVariable
			? retainedAxisRangePercent(info.variableAxes, workspaceStore.variation.selections.value)
			: null

		return {
			activeFeatures: totalFeatures > 0 ? activeFeatures : null,
			selectedChars,
			totalChars,
			totalFeatures,
			variable: variablePercent == null ? null : `${variablePercent}% variable`,
		}
	})

	const lastBuiltSizes = useRef<{ result: number; source: number } | null>(null)
	const isSelectionEmpty = selectionStore.activeCodePoints.value.size === 0

	if (isSelectionEmpty) {
		lastBuiltSizes.current = null
	} else if (!isGeneratingDelayed.value && generatorStore.result.value) {
		lastBuiltSizes.current = {
			result: generatorStore.resultSize.value,
			source: generatorStore.sourceSize.value,
		}
	}

	if (!stats.value) return null

	const sourceSize = generatorStore.sourceSize.value
	const sourceSizes = { result: sourceSize, source: sourceSize }
	const sizes = isSelectionEmpty ? sourceSizes : (lastBuiltSizes.current ?? sourceSizes)
	const source = formatFilesize(sizes.source)
	const result = formatFilesize(sizes.result)
	const hasSharedUnit = source.unit === result.unit

	const savingsPercent = (() => {
		if (!sizes.result || !sizes.source) return '0'

		const diff = 1 - sizes.result / sizes.source

		const percent = Math.round(diff * 100)
		const cappedPercent = Math.min(percent, 99)
		if (cappedPercent < 0) return `+${Math.abs(cappedPercent)}`

		return String(cappedPercent)
	})()
	const savingsSign = savingsPercent.startsWith('+') ? '+' : '−'
	const savingsValue = savingsPercent.replace(/^\+/, '')

	return (
		<div class={s.stats}>
			<span>
				{stats.value.selectedChars}
				<span class={s.total}> / {stats.value.totalChars}</span>
				<span class={s.total}> {plural(stats.value.totalChars, 'char')}</span>
				<span class={s.selected}> {plural(stats.value.selectedChars, 'char')}</span>
			</span>

			{stats.value.activeFeatures !== null && (
				<span>
					{stats.value.activeFeatures}
					<span class={s.total}> / {stats.value.totalFeatures}</span>
					<span class={s.total}> {plural(stats.value.totalFeatures, 'feature')}</span>
					<span class={s.selected}> {plural(stats.value.activeFeatures, 'feature')}</span>
				</span>
			)}

			{stats.value.variable && <span class={s.axis}>{stats.value.variable}</span>}

			<span>
				<span class={merge(s.comparison, s['no-wrap'])}>
					<Crossfade contentKey={`${source.value}-${source.unit}`}>{source.value}</Crossfade>
					{!hasSharedUnit && ` ${source.unit}`}
					{' → '}
					<Crossfade contentKey={`${result.value}-${result.unit}`}>{result.value}</Crossfade>
					{` ${result.unit}`}
				</span>{' '}
				<span class={s['no-wrap']}>
					<span class={s.punctuation}>(</span>
					{savingsSign}
					<Crossfade contentKey={savingsValue}>{savingsValue}</Crossfade>%
					<span class={s.punctuation}>)</span>
				</span>
			</span>
		</div>
	)
}
