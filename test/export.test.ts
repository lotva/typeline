import { deepStrictEqual, match, doesNotMatch, throws } from 'node:assert/strict'
import { test } from 'node:test'

import type { FontMeta } from '../src/modules/engine'

import {
	createFontFace,
	createPyftsubsetCommand,
} from '../src/modules/root/modules/exporter/lib/export-code'
import {
	createMetricsAdjustCss,
	normalizeFontMetrics,
} from '../src/modules/root/modules/exporter/metrics-adjust/font-metrics'

const meta: FontMeta = {
	codePoints: [0x41, 0x42, 0x44],
	familyName: "Example's Sans",
	fileSize: 1,
	format: 'WOFF2',
	fullName: "Example's Sans Italic",
	isVariable: true,
	layoutFeatures: [
		{
			context: null,
			defaultState: 'on',
			examples: ['fi'],
			lang: null,
			language: null,
			name: 'Standard Ligatures',
			script: 'latn',
			tag: 'liga',
		},
		{
			context: null,
			defaultState: 'on',
			examples: ['AV'],
			lang: null,
			language: null,
			name: 'Kerning',
			script: 'latn',
			tag: 'kern',
		},
		{
			context: null,
			defaultState: 'on',
			examples: ['fi'],
			lang: null,
			language: null,
			name: 'Standard Ligatures',
			script: 'latn',
			tag: 'liga',
		},
	],
	namedInstances: [],
	style: 'italic',
	subfamilyName: 'Italic',
	variableAxes: [{ default: 400, max: 900, min: 100, name: 'Weight', tag: 'wght' }],
	weight: 400,
	width: 100,
}

const codePoints = new Set([0x41, 0x42, 0x44])

test('creates CSS for the selected characters and font metadata', () => {
	const css = createFontFace({ codePoints, fontName: 'example-subset.woff2', meta })

	match(css, /font-family: 'Example\\'s Sans';/)
	match(css, /font-weight: 100 900;/)
	doesNotMatch(css, /font-stretch:/)
	match(css, /font-style: italic;/)
	match(css, /src: url\('\.\/example-subset\.woff2'\) format\('woff2'\);/)
	match(css, /unicode-range: U\+41-42, U\+44;/)
})

test('describes variable width and slant axes in CSS', () => {
	const css = createFontFace({
		codePoints,
		fontName: 'example-subset.woff2',
		meta: {
			...meta,
			variableAxes: [
				...meta.variableAxes,
				{ default: 100, max: 125, min: 75, name: 'Width', tag: 'wdth' },
				{ default: 0, max: 0, min: -12, name: 'Slant', tag: 'slnt' },
			],
		},
	})

	match(css, /font-stretch: 75% 125%;/)
	match(css, /font-style: oblique 0deg 12deg;/)

	const pinned = createFontFace({
		codePoints,
		fontName: 'example-subset.woff2',
		meta: {
			...meta,
			variableAxes: [{ default: 0, max: 0, min: -12, name: 'Slant', tag: 'slnt' }],
		},
		variationAxes: { slnt: -10 },
	})

	match(pinned, /font-style: oblique 10deg;/)
})

test('does not generate export snippets without selected characters', () => {
	throws(
		() => createFontFace({ codePoints: new Set(), fontName: 'example-subset.woff2', meta }),
		/Select at least one character/,
	)
	throws(
		() =>
			createPyftsubsetCommand({
				codePoints: new Set(),
				fontName: 'example-subset.woff2',
				meta,
				sourceName: 'example.woff2',
			}),
		/Select at least one character/,
	)
})

test('creates a reproducible pyftsubset command', () => {
	deepStrictEqual(
		createPyftsubsetCommand({
			codePoints,
			fontName: 'example-subset.woff2',
			meta,
			sourceName: "example's font.woff2",
		}),
		"pyftsubset \\\n  'example'\"'\"'s font.woff2' \\\n  --output-file='example-subset.woff2' \\\n  --flavor=woff2 \\\n  --layout-features='liga,kern' \\\n  --unicodes='U+41-42,U+44'",
	)
})

test('exports only the selected layout features', () => {
	deepStrictEqual(
		createPyftsubsetCommand({
			codePoints,
			fontName: 'example-subset.woff2',
			meta,
			selectedFeatures: new Set(['kern']),
			sourceName: 'example.woff2',
		}),
		"pyftsubset \\\n  'example.woff2' \\\n  --output-file='example-subset.woff2' \\\n  --flavor=woff2 \\\n  --layout-features='kern' \\\n  --unicodes='U+41-42,U+44'",
	)

	deepStrictEqual(
		createPyftsubsetCommand({
			codePoints,
			fontName: 'example-subset.woff2',
			meta,
			selectedFeatures: new Set(),
			sourceName: 'example.woff2',
		}),
		"pyftsubset \\\n  'example.woff2' \\\n  --output-file='example-subset.woff2' \\\n  --flavor=woff2 \\\n  --layout-features='' \\\n  --unicodes='U+41-42,U+44'",
	)
})

test('keeps exported layout features in the same order as the feature list', () => {
	const font: FontMeta = {
		...meta,
		layoutFeatures: [
			{
				context: null,
				defaultState: 'fixed',
				examples: [],
				lang: null,
				language: null,
				name: 'Kerning',
				script: null,
				tag: 'kern',
			},
			{
				context: null,
				defaultState: 'off',
				examples: [],
				lang: null,
				language: null,
				name: 'Stylistic Alternates',
				script: null,
				tag: 'salt',
			},
			{
				context: null,
				defaultState: 'on',
				examples: [],
				lang: null,
				language: null,
				name: 'Standard Ligatures',
				script: null,
				tag: 'liga',
			},
		],
	}

	const command = createPyftsubsetCommand({
		codePoints,
		fontName: 'example-subset.woff2',
		meta: font,
		selectedFeatures: new Set(['kern', 'liga', 'salt']),
		sourceName: 'example.woff2',
	})

	match(command, /--layout-features='salt,liga,kern'/)
})

test('exports the selected axis range and its matching FontTools commands', () => {
	const variationAxes = { wght: { default: 500, max: 600, min: 500 } }
	const css = createFontFace({
		codePoints,
		fontName: 'example-subset.woff2',
		meta,
		variationAxes,
	})
	const command = createPyftsubsetCommand({
		codePoints,
		fontName: 'example-subset.woff2',
		meta,
		sourceName: 'example.woff2',
		variationAxes,
	})

	match(css, /font-weight: 500 600;/)
	deepStrictEqual(
		command,
		"fonttools varLib.instancer \\\n  'example.woff2' \\\n  'wght=500:500:600' \\\n  -o 'example-subset-axes.woff2' && \\\npyftsubset \\\n  'example-subset-axes.woff2' \\\n  --output-file='example-subset.woff2' \\\n  --flavor=woff2 \\\n  --layout-features='liga,kern' \\\n  --unicodes='U+41-42,U+44'",
	)

	const pinned = createFontFace({
		codePoints,
		fontName: 'example-subset.woff2',
		meta,
		variationAxes: { wght: 550 },
	})
	match(pinned, /font-weight: 550;/)
})

test('rounds and formats font metrics adjust values', () => {
	const metrics = normalizeFontMetrics({ capHeight: 0.7137, chWidth: 0.5844, exHeight: 0.5176 })

	deepStrictEqual(metrics, { capHeight: 0.714, chWidth: 0.584, exHeight: 0.518 })

	for (const [metric, declaration] of [
		['exHeight', 'ex-height 0.518'],
		['chWidth', 'ch-width 0.584'],
		['capHeight', 'cap-height 0.714'],
	] as const) {
		deepStrictEqual(
			createMetricsAdjustCss(metrics, metric),
			`html {
	font-size-adjust: ${declaration};
}`,
		)
	}
})

test('rejects unavailable browser font metrics', () => {
	throws(
		() => normalizeFontMetrics({ capHeight: 0.7, chWidth: 0, exHeight: 0.5 }),
		/Font metric must be positive/,
	)
})
