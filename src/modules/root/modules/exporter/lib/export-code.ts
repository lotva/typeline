import { sortLayoutFeatures, type FontMeta, type VariationAxes } from '@/modules/engine'
import { effectiveAxisBounds } from '@/modules/root/modules/variable-axes'

import { serializeUnicodeRange } from '../../../lib/unicode-range'

function cssString(value: string) {
	return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

function shellArgument(value: string) {
	return `'${value.replaceAll("'", `'"'"'`)}'`
}

function formatNumber(value: number) {
	return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)))
}

function formatRange(bounds: readonly [number, number], format: (value: number) => string) {
	return bounds[0] === bounds[1] ? format(bounds[0]) : `${format(bounds[0])} ${format(bounds[1])}`
}

function fontWeight(meta: FontMeta, variationAxes: VariationAxes) {
	const bounds = effectiveAxisBounds(meta, 'wght', variationAxes)
	if (bounds) return formatRange(bounds, formatNumber)
	return String(meta.weight ?? 400)
}

function fontStretch(meta: FontMeta, variationAxes: VariationAxes) {
	const bounds = effectiveAxisBounds(meta, 'wdth', variationAxes)
	if (bounds) {
		if (bounds[0] === 100 && bounds[1] === 100) return null
		return formatRange(bounds, (value) => `${formatNumber(value)}%`)
	}

	const width = meta.width ?? 100
	if (width === 100) return null
	return `${formatNumber(width)}%`
}

function fontStyle(meta: FontMeta, variationAxes: VariationAxes) {
	const bounds = effectiveAxisBounds(meta, 'slnt', variationAxes)
	if (!bounds) return meta.style
	return `oblique ${formatRange([-bounds[1], -bounds[0]], (value) => `${formatNumber(value)}deg`)}`
}

function requireCodePoints(codePoints: ReadonlySet<number>) {
	if (codePoints.size === 0) throw new Error('Select at least one character before exporting')
}

function uniqueFeatureTags(meta: FontMeta) {
	return [
		...new Set(
			sortLayoutFeatures(meta.layoutFeatures)
				.map((feature) => feature.tag.trim())
				.filter(Boolean),
		),
	]
}

function formatCommand(parts: string[]) {
	return parts.join(' \\\n  ')
}

export function createFontFace({
	codePoints,
	fontName,
	meta,
	variationAxes = {},
}: {
	codePoints: ReadonlySet<number>
	fontName: string
	meta: FontMeta
	variationAxes?: VariationAxes
}) {
	requireCodePoints(codePoints)
	const family = meta.familyName ?? meta.fullName ?? 'Subset font'
	const stretch = fontStretch(meta, variationAxes)
	const lines = [
		`@font-face {`,
		`\tfont-family: ${cssString(family)};`,
		`\tfont-weight: ${fontWeight(meta, variationAxes)};`,
		...(stretch ? [`\tfont-stretch: ${stretch};`] : []),
		`\tfont-style: ${fontStyle(meta, variationAxes)};`,
		`\tfont-display: swap;`,
		`\tsrc: url(${cssString(`./${fontName}`)}) format('woff2');`,
		`\tunicode-range: ${serializeUnicodeRange(codePoints)};`,
		`}`,
	]

	return lines.join('\n')
}

export function createPyftsubsetCommand({
	codePoints,
	fontName,
	meta,
	selectedFeatures,
	sourceName,
	variationAxes = {},
}: {
	codePoints: ReadonlySet<number>
	fontName: string
	meta: FontMeta
	selectedFeatures?: ReadonlySet<string>
	sourceName: string
	variationAxes?: VariationAxes
}) {
	requireCodePoints(codePoints)
	const features = uniqueFeatureTags(meta).filter(
		(tag) => selectedFeatures === undefined || selectedFeatures.has(tag),
	)
	const changedAxes = Object.entries(variationAxes)
	const extension = sourceName.match(/\.[^/.]+$/)?.[0] ?? '.ttf'
	const intermediateName = `${fontName.replace(/\.woff2$/i, '')}-axes${extension}`

	const instancerArgs =
		changedAxes.length === 0
			? null
			: [
					'fonttools varLib.instancer',
					shellArgument(sourceName),
					...changedAxes.map(([tag, value]) =>
						shellArgument(
							`${tag}=${typeof value === 'number' ? value : `${value.min}:${value.default}:${value.max}`}`,
						),
					),
					`-o ${shellArgument(intermediateName)}`,
				]

	const args = [
		'pyftsubset',
		shellArgument(instancerArgs ? intermediateName : sourceName),
		`--output-file=${shellArgument(fontName)}`,
		'--flavor=woff2',
		...(features.length > 0 || selectedFeatures !== undefined
			? [`--layout-features=${shellArgument(features.join(','))}`]
			: []),
		`--unicodes=${shellArgument(serializeUnicodeRange(codePoints).replaceAll(', ', ','))}`,
	]

	return instancerArgs
		? `${formatCommand(instancerArgs)} && \\\n${formatCommand(args)}`
		: formatCommand(args)
}
