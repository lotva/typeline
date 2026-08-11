import { useComputed, type ReadonlySignal } from '@preact/signals'
import { useRef } from 'preact/hooks'

import { Crossfade } from '@/common/ui/Crossfade'
import { formatFilesize } from '@/modules/root/lib/format'
import { generatorStore, selectionStore, workspaceStore } from '@/modules/root/model/workspace'

import s from './Footer.module.css'

export function Stats({ isGeneratingDelayed }: { isGeneratingDelayed: ReadonlySignal<boolean> }) {
	const stats = useComputed(() => {
		const info = workspaceStore.fontMeta.value
		const data = workspaceStore.fontData.value
		if (!info || !data) return null

		const totalChars = info.codePoints.length
		const selectedChars = selectionStore.activeCodePoints.value.size

		const totalFeatures = info.layoutFeatures.length
		const activeFeatures = totalFeatures

		const variablePercent = 100

		return {
			chars: `${selectedChars} / ${totalChars} chars`,
			features: totalFeatures > 0 ? `${activeFeatures} / ${totalFeatures} features` : null,
			variable: info.isVariable ? `${variablePercent}% variable` : null,
		}
	})

	const frozenResultSize = useRef(generatorStore.resultSize.value)
	const frozenSourceSize = useRef(generatorStore.sourceSize.value)
	const currentResult = generatorStore.resultSize.value
	const currentSource = generatorStore.sourceSize.value

	if (!isGeneratingDelayed.value) {
		frozenResultSize.current = currentResult
		frozenSourceSize.current = currentSource
	}

	if (!stats.value) return null

	const resultSize = frozenResultSize.current
	const sourceSize = frozenSourceSize.current
	const size = formatFilesize(resultSize || sourceSize)
	const source = formatFilesize(sourceSize)

	const savingsPercent = (() => {
		if (!resultSize) return '0'

		const diff = 1 - resultSize / sourceSize

		const percent = Math.round(diff * 100)
		const cappedPercent = Math.min(percent, 99)
		if (cappedPercent < 0) return `+${Math.abs(cappedPercent)}`

		return String(cappedPercent)
	})()

	return (
		<div class={s.stats}>
			<span>{stats.value.chars}</span>

			{stats.value.features && <span>{stats.value.features}</span>}
			{stats.value.variable && <span>{stats.value.variable}</span>}

			<span>
				<Crossfade contentKey={size.value}>{size.value}</Crossfade>
				{` ${size.unit} of ${source.value} ${source.unit}`}
				<>
					{' ('}−<Crossfade contentKey={savingsPercent}>{savingsPercent}</Crossfade>%)
				</>
			</span>
		</div>
	)
}
