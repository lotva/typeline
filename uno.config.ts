import { defineConfig, presetIcons, presetWind4 } from 'unocss'

export default defineConfig({
	presets: [
		presetIcons({
			extraProperties: {
				display: 'inline-block',
				height: '1.45cap',
				position: 'relative',
				top: '-1px',
				'vertical-align': 'middle',
				width: '1.45cap',
			},
		}),
		presetWind4({
			preflight: 'on-demand',
			preflights: {
				reset: false,
				theme: {
					mode: 'on-demand',
				},
			},
		}),
	],

	/**
	 * @link https://rhythm.lotva.ru
	 */
	rules: [
		[
			/^([pmwh]|min-w|gap|inset|top|right|bottom|left|start|end)(?:-?([trblxyse]|bs|be))?-([\d.]+)g(r)?$/,
			(match) => {
				const [, property, directive, multiplier, isRelative] = match

				const gapVariableName = isRelative ? '--gap--relative' : '--gap'
				const value = `calc(var(${gapVariableName}) * ${multiplier})`

				const basePropertyMap: Record<string, string> = {
					bottom: 'bottom',
					gap: 'gap',
					h: 'height',
					inset: 'inset',
					left: 'left',
					m: 'margin',
					p: 'padding',
					right: 'right',
					top: 'top',
					w: 'width',
				}

				const base = basePropertyMap[property]
				if (!base) return

				if (property === 'gap') {
					if (directive === 'x') return { 'column-gap': value }
					if (directive === 'y') return { 'row-gap': value }
					if (!directive) return { gap: value }
					return
				}

				const coordinates = ['top', 'right', 'bottom', 'left']
				if (coordinates.includes(property)) {
					return { [base]: value }
				}

				const directiveMap: Record<string, string[]> = {
					'': [base],
					b: [`${base}-bottom`],
					be: [`${base}-block-end`],
					bs: [`${base}-block-start`],
					e: [`${base}-inline-end`],
					l: [`${base}-left`],
					r: [`${base}-right`],
					s: [`${base}-inline-start`],
					t: [`${base}-top`],
					x: [`${base}-inline-start`, `${base}-inline-end`],
					y: [`${base}-block-start`, `${base}-block-end`],
				}

				const properties = directiveMap[directive ?? '']
				if (!properties) return

				return Object.fromEntries(properties.map((p) => [p, value]))
			},
		],
	],
})
