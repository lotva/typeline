import type { ComponentChildren } from 'preact'

import { useComputed, useSignal, type ReadonlySignal } from '@preact/signals'

import type { FontMeta } from '@/modules/engine'

import { clamp } from '@/common/lib/clamp'
import { Slider } from '@/common/ui/slider'
import { Specimen } from '@/common/ui/Specimen'

import type { Axis, AxisSelections } from '../lib/types'

import { axisStep } from '../lib/effective'
import { previewRangeVariationSettings, previewVariationSettings } from '../lib/preview'
import { sampleText } from '../lib/sample-text'
import { axisLabel, formatAxisValue } from '../lib/selection'
import s from './AxisPreviews.module.css'

function PreviewCard({
	children,
	fontFamily,
	axisTag,
	meta,
	settings,
	text,
	title,
}: {
	children: ComponentChildren
	fontFamily: ReadonlySignal<string | null>
	axisTag?: string
	meta?: string
	settings: ReadonlySignal<string>
	text: string
	title: string
}) {
	return (
		<article class={s.card}>
			<header class={s.heading}>
				<h2 class={s.title}>
					{title} {axisTag && <span class={s.tag}>{axisTag}</span>}
				</h2>

				{meta && <span class={s.meta}>{meta}</span>}
			</header>

			<Specimen
				fontFamily={fontFamily}
				fontVariationSettings={settings}
				layout="nowrap"
				text={text}
			/>

			{children}
		</article>
	)
}

function CombinedPreview({
	axes,
	fontFamily,
	selections,
	text,
}: {
	axes: Axis[]
	fontFamily: ReadonlySignal<string | null>
	selections: ReadonlySignal<AxisSelections>
	text: string
}) {
	const position = useSignal(50)
	const selected = selections.value
	const fixed = axes.every((axis) => selected[axis.tag]?.min === selected[axis.tag]?.max)
	const settings = useComputed(() =>
		previewRangeVariationSettings(axes, selections.value, position.value),
	)

	return (
		<PreviewCard
			fontFamily={fontFamily}
			settings={settings}
			text={text}
			title="Preview"
		>
			<Slider
				class={s.slider}
				disabled={fixed}
				formatValue={(value) => `${value}%`}
				label="Across all axes"
				readout
				value={position.value}
				onChange={(next) => {
					position.value = next
				}}
			/>
		</PreviewCard>
	)
}

function AxisPreview({
	axis,
	axes,
	fontFamily,
	selections,
	text,
}: {
	axis: Axis
	axes: Axis[]
	fontFamily: ReadonlySignal<string | null>
	selections: ReadonlySignal<AxisSelections>
	text: string
}) {
	const picked = useSignal(axis.default)
	const selection = useComputed(() => selections.value[axis.tag])
	const settings = useComputed(() => {
		const currentSelections = selections.value
		const range = currentSelections[axis.tag]
		const value = range ? clamp(picked.value, range.min, range.max) : axis.default
		return previewVariationSettings(axes, currentSelections, axis.tag, value)
	})
	const range = selection.value
	if (!range) return null

	const { min, max } = range
	const value = clamp(picked.value, min, max)
	const title = axisLabel(axis)

	return (
		<PreviewCard
			fontFamily={fontFamily}
			axisTag={axis.tag}
			meta={`Default: ${formatAxisValue(axis, axis.default)}`}
			settings={settings}
			text={text}
			title={title}
		>
			<Slider
				ariaLabel={`${title} preview`}
				class={s.slider}
				disabled={min === max}
				formatValue={(next) => formatAxisValue(axis, next)}
				label="Preview"
				max={max}
				min={min}
				readout
				step={axisStep(axis)}
				value={value}
				onChange={(next) => {
					picked.value = next
				}}
			/>
		</PreviewCard>
	)
}

export function AxisPreviews({
	fontFamily,
	meta,
	selections,
}: {
	fontFamily: ReadonlySignal<string | null>
	meta: FontMeta
	selections: ReadonlySignal<AxisSelections>
}) {
	const axes = meta.variableAxes
	const text = sampleText(meta.codePoints)

	return (
		<div class={s.previews}>
			{axes.length > 1 && (
				<CombinedPreview
					axes={axes}
					fontFamily={fontFamily}
					selections={selections}
					text={text}
				/>
			)}

			{axes.map((axis) => (
				<AxisPreview
					key={axis.tag}
					axis={axis}
					axes={axes}
					fontFamily={fontFamily}
					selections={selections}
					text={text}
				/>
			))}
		</div>
	)
}
