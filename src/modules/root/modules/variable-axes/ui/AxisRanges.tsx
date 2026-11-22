import { useEffect, useRef } from 'preact/hooks'

import { trackEvent } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'
import { RangeField } from '@/common/ui/slider'
import workspaceCard from '@/modules/root/ui/WorkspaceCard.module.css'

import type { Axis } from '../lib/types'
import type { VariationStore } from '../model/variation'

import { axisStep } from '../lib/effective'
import { axisLabel } from '../lib/selection'
import s from './AxisRanges.module.css'
import section from './section.module.css'

function AxisRange({ axis, variation }: { axis: Axis; variation: VariationStore }) {
	const selection = variation.selections.value[axis.tag]
	const changeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

	useEffect(
		() => () => {
			if (changeTimer.current !== null) clearTimeout(changeTimer.current)
		},
		[],
	)

	if (!selection) return null

	function handleRangeChange(range: [number, number]) {
		variation.setRange(axis.tag, range)
		if (changeTimer.current !== null) clearTimeout(changeTimer.current)

		changeTimer.current = setTimeout(() => {
			trackEvent('variable-axis-range-changed', {
				axes: Object.keys(variation.selections.value).length,
			})
		}, 600)
	}

	return (
		<RangeField
			label={axisLabel(axis)}
			tag={axis.tag}
			min={axis.min}
			max={axis.max}
			step={axisStep(axis)}
			value={[selection.min, selection.max]}
			pinned={selection.pinned}
			onChange={handleRangeChange}
			onPinnedChange={(pinned) => {
				variation.setPinned(axis.tag, pinned)
				trackEvent('variable-axis-pinned', {
					axes: Object.keys(variation.selections.value).length,
					pinned,
				})
			}}
		/>
	)
}

export function AxisRanges({ axes, variation }: { axes: Axis[]; variation: VariationStore }) {
	return (
		<section
			class={merge(section.section, workspaceCard.card)}
			aria-labelledby="axis-ranges-heading"
		>
			<h2
				id="axis-ranges-heading"
				class={section.caption}
			>
				Axis ranges
			</h2>
			<div class={s.ranges}>
				{axes.map((axis) => (
					<AxisRange
						key={axis.tag}
						axis={axis}
						variation={variation}
					/>
				))}
			</div>
		</section>
	)
}
