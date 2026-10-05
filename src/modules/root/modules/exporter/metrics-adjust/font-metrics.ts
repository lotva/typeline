import type { FontMeta, VariationAxes } from '@/modules/engine'

import { effectiveAxisDefault, findAxis } from '@/modules/root/modules/variable-axes'

export interface FontMetrics {
	capHeight: number
	chWidth: number
	exHeight: number
}

export type FontMetric = keyof FontMetrics

const PRECISION = 3

function roundMetric(value: number) {
	if (!Number.isFinite(value) || value <= 0) throw new Error('Font metric must be positive')
	return Number(value.toFixed(PRECISION))
}

function defaultAxisValue(meta: FontMeta, tag: string, variationAxes: VariationAxes) {
	const axis = findAxis(meta, tag)
	if (!axis) return undefined
	return effectiveAxisDefault(axis, variationAxes)
}

function variationSettings(meta: FontMeta, variationAxes: VariationAxes) {
	return meta.variableAxes
		.map((axis) => `"${axis.tag}" ${effectiveAxisDefault(axis, variationAxes)}`)
		.join(', ')
}

function createProbe(family: string, meta: FontMeta, variationAxes: VariationAxes) {
	const root = document.createElement('div')
	Object.assign(root.style, {
		contain: 'layout style',
		fontFamily: `"${family}"`,
		fontSize: '100px',
		fontStretch: `${defaultAxisValue(meta, 'wdth', variationAxes) ?? meta.width ?? 100}%`,
		fontStyle: meta.style,
		fontSynthesis: 'none',
		fontVariationSettings: variationSettings(meta, variationAxes),
		fontWeight: String(defaultAxisValue(meta, 'wght', variationAxes) ?? meta.weight ?? 400),
		insetBlockStart: '-10000px',
		position: 'fixed',
		visibility: 'hidden',
	})

	const em = document.createElement('div')
	const ex = document.createElement('div')
	const cap = document.createElement('div')

	Object.assign(em.style, { blockSize: '10em', inlineSize: '10em' })
	Object.assign(ex.style, { blockSize: '10ex', inlineSize: '10ch' })
	Object.assign(cap.style, { blockSize: '10cap', inlineSize: '10ch' })
	root.append(em, ex, cap)

	return { cap, em, ex, root }
}

export async function measureFontMetrics(
	family: string,
	meta: FontMeta,
	variationAxes: VariationAxes = {},
): Promise<FontMetrics> {
	await document.fonts.load(`100px ${JSON.stringify(family)}`)
	const probe = createProbe(family, meta, variationAxes)

	try {
		document.body.append(probe.root)

		const emRect = probe.em.getBoundingClientRect()
		const exRect = probe.ex.getBoundingClientRect()
		const capRect = probe.cap.getBoundingClientRect()

		return normalizeFontMetrics({
			capHeight: capRect.height / emRect.height,
			chWidth: exRect.width / emRect.width,
			exHeight: exRect.height / emRect.height,
		})
	} finally {
		probe.root.remove()
	}
}

export function normalizeFontMetrics(metrics: FontMetrics): FontMetrics {
	return {
		capHeight: roundMetric(metrics.capHeight),
		chWidth: roundMetric(metrics.chWidth),
		exHeight: roundMetric(metrics.exHeight),
	}
}

const CSS_METRIC_NAMES: Record<FontMetric, string> = {
	capHeight: 'cap-height',
	chWidth: 'ch-width',
	exHeight: 'ex-height',
}

export function createMetricsAdjustCss(metrics: FontMetrics, metric: FontMetric) {
	return `html {
	font-size-adjust: ${CSS_METRIC_NAMES[metric]} ${metrics[metric]};
}`
}
