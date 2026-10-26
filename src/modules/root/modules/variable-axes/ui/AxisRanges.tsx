import { RangeField } from '@/common/ui/slider'

import type { Axis } from '../lib/types'
import type { VariationStore } from '../model/variation'

import { axisStep } from '../lib/effective'
import { axisLabel, axisPrecision } from '../lib/selection'
import s from './AxisRanges.module.css'
import section from './section.module.css'

function AxisRange({ axis, variation }: { axis: Axis; variation: VariationStore }) {
	const selection = variation.selections.value[axis.tag]
	if (!selection) return null

	return (
		<RangeField
			label={axisLabel(axis)}
			tag={axis.tag}
			min={axis.min}
			max={axis.max}
			step={axisStep(axis)}
			value={[selection.min, selection.max]}
			pinned={selection.pinned}
			precision={axisPrecision(axis)}
			onChange={(range) => variation.setRange(axis.tag, range)}
			onPinnedChange={(pinned) => variation.setPinned(axis.tag, pinned)}
		/>
	)
}

export function AxisRanges({ axes, variation }: { axes: Axis[]; variation: VariationStore }) {
	return (
		<section
			class={section.section}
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
