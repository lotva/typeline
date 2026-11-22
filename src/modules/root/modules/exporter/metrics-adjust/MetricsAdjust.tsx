import { useComputed, useSignal, type Signal } from '@preact/signals'
import { useEffect, useId } from 'preact/hooks'

import type { FontMeta, VariationAxes } from '@/modules/engine'

import { trackEvent, trackFailure } from '@/common/lib/analytics'
import { merge } from '@/common/lib/merge'

import { CodeBlock } from '../ui/CodeBlock'
import {
	createMetricsAdjustCss,
	measureFontMetrics,
	type FontMetric,
	type FontMetrics,
} from './font-metrics'
import s from './MetricsAdjust.module.css'

const METRIC_OPTIONS = [
	{ id: 'exHeight', label: 'ex-height' },
	{ id: 'capHeight', label: 'cap-height' },
	{ id: 'chWidth', label: 'ch-width' },
] as const

type Measurement =
	| { status: 'loading' }
	| { status: 'ready'; metrics: FontMetrics }
	| { status: 'failed' }

function MetricOption({
	metric,
	name,
	option,
}: {
	metric: Signal<FontMetric>
	name: string
	option: (typeof METRIC_OPTIONS)[number]
}) {
	const checked = useComputed(() => metric.value === option.id)

	return (
		<label class={s.option}>
			<input
				class={merge(s.input, 'visually-hidden')}
				type="radio"
				name={name}
				value={option.id}
				checked={checked}
				onChange={() => {
					metric.value = option.id
					trackEvent('font-metric-selected', { metric: option.id })
				}}
			/>
			<span>{option.label}</span>
		</label>
	)
}

function MetricPicker({ metric }: { metric: Signal<FontMetric> }) {
	const name = useId()

	return (
		<fieldset class={s.options}>
			<legend class="visually-hidden">Metric for font-size-adjust</legend>
			{METRIC_OPTIONS.map((option) => (
				<MetricOption
					key={option.id}
					metric={metric}
					name={name}
					option={option}
				/>
			))}
		</fieldset>
	)
}

export function MetricsAdjust({
	fontFamily,
	meta,
	variationAxes,
}: {
	fontFamily: string | null
	meta: FontMeta
	variationAxes: VariationAxes
}) {
	const metric = useSignal<FontMetric>('exHeight')
	const measurement = useSignal<Measurement>({ status: 'loading' })
	const output = useComputed(() => {
		if (measurement.value.status !== 'ready') {
			const message =
				measurement.value.status === 'loading'
					? 'Calculating font metrics…'
					: 'Font metrics unavailable.'
			return `html {\n\t/* ${message} */\n}`
		}

		return createMetricsAdjustCss(measurement.value.metrics, metric.value)
	})

	useEffect(() => {
		if (!fontFamily) {
			measurement.value = { status: 'loading' }
			return
		}

		let canceled = false
		measurement.value = { status: 'loading' }

		void measureFontMetrics(fontFamily, meta, variationAxes)
			.then((nextMetrics) => {
				if (!canceled) {
					measurement.value = { metrics: nextMetrics, status: 'ready' }
				}
			})
			.catch((error) => {
				if (canceled) return
				console.error('Font metrics measurement failed:', error)
				trackFailure('font-metrics', error, {
					axes: Object.keys(variationAxes).length,
					format: meta.format,
					operation: 'font-metrics',
					stage: 'measure',
					variable: meta.isVariable,
				})
				measurement.value = { status: 'failed' }
			})

		return () => {
			canceled = true
		}
	}, [fontFamily, measurement, meta, variationAxes])

	return (
		<CodeBlock
			footer={<MetricPicker metric={metric} />}
			language="css"
			title="Reduce layout shift with fallback metrics"
			onCopy={() => trackEvent('export-snippet-copied', { snippet: 'font-metrics' })}
			onCopyError={(error) =>
				trackFailure('export-copy', error, {
					operation: 'export-copy',
					snippet: 'font-metrics',
					stage: 'clipboard-write',
				})
			}
		>
			{output.value}
		</CodeBlock>
	)
}
