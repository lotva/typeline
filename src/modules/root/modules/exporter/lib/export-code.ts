import type { FontMeta } from '@/modules/engine'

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

function fontWeight(meta: FontMeta) {
	const weightAxis = meta.variableAxes.find((axis) => axis.tag.toLowerCase() === 'wght')
	if (weightAxis) return `${formatNumber(weightAxis.min)} ${formatNumber(weightAxis.max)}`
	return String(meta.weight ?? 400)
}

function fontStretch(meta: FontMeta) {
	const widthAxis = meta.variableAxes.find((axis) => axis.tag.toLowerCase() === 'wdth')
	if (widthAxis) {
		if (widthAxis.min === 100 && widthAxis.max === 100) return null
		return `${formatNumber(widthAxis.min)}% ${formatNumber(widthAxis.max)}%`
	}

	const width = meta.width ?? 100
	if (width === 100) return null
	return `${formatNumber(width)}%`
}

function fontStyle(meta: FontMeta) {
	const slantAxis = meta.variableAxes.find((axis) => axis.tag.toLowerCase() === 'slnt')
	if (!slantAxis) return meta.style
	return `oblique ${formatNumber(slantAxis.min)}deg ${formatNumber(slantAxis.max)}deg`
}

function requireCodePoints(codePoints: ReadonlySet<number>) {
	if (codePoints.size === 0) throw new Error('Select at least one character before exporting')
}

function uniqueFeatureTags(meta: FontMeta) {
	return [...new Set(meta.layoutFeatures.map((feature) => feature.tag.trim()).filter(Boolean))]
}

export function createFontFace({
	codePoints,
	fontName,
	meta,
}: {
	codePoints: ReadonlySet<number>
	fontName: string
	meta: FontMeta
}) {
	requireCodePoints(codePoints)
	const family = meta.familyName ?? meta.fullName ?? 'Subset font'
	const stretch = fontStretch(meta)
	const lines = [
		`@font-face {`,
		`\tfont-family: ${cssString(family)};`,
		`\tfont-weight: ${fontWeight(meta)};`,
		...(stretch ? [`\tfont-stretch: ${stretch};`] : []),
		`\tfont-style: ${fontStyle(meta)};`,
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
	sourceName,
}: {
	codePoints: ReadonlySet<number>
	fontName: string
	meta: FontMeta
	sourceName: string
}) {
	requireCodePoints(codePoints)
	const features = uniqueFeatureTags(meta)
	const args = [
		'pyftsubset',
		shellArgument(sourceName),
		`--output-file=${shellArgument(fontName)}`,
		'--flavor=woff2',
		...(features.length > 0 ? [`--layout-features=${features.join(',')}`] : []),
		`--unicodes=${shellArgument(serializeUnicodeRange(codePoints).replaceAll(', ', ','))}`,
	]

	return args.join(' ')
}

export { uniqueFeatureTags }
