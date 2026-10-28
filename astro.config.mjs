// @ts-check

import preact from '@astrojs/preact'
import pwa from '@vite-pwa/astro'
import { defineConfig } from 'astro/config'
import unocss from 'unocss/astro'

const microlighterGrammars = {
	name: 'microlighter-grammars',
	transform(/** @type {string} */ code, /** @type {string} */ id) {
		if (!id.includes('microlighter/dist/grammar-dependencies.js')) return

		return [
			"import cssGrammar from './grammars/css.js'",
			"import powershellGrammar from './grammars/powershell.js'",
			'const grammarModules = { css: cssGrammar, powershell: powershellGrammar }',
			code.replace(
				'import(`./grammars/${language}.js`)',
				'Promise.resolve({ default: grammarModules[language] ?? null })',
			),
		].join('\n')
	},
}

export default defineConfig({
	site: 'https://typeline.lotva.ru',

	integrations: [
		preact(),
		unocss(),
		pwa({
			manifest: {
				background_color: '#141414',
				description:
					'Remove unused characters, toggle OpenType features, and clamp variable axes to reduce font payload. Works locally.',
				name: 'Typeline',
				short_name: 'Typeline',
				theme_color: '#141414',
			},
			registerType: 'prompt',
			workbox: {
				globPatterns: ['**/*.{bin,css,html,js,json,png,svg,ttf,txt,wasm,webp,woff2}'],
			},
		}),
	],

	vite: {
		optimizeDeps: { exclude: ['microlighter'] },
		plugins: [microlighterGrammars],
		worker: {
			format: 'es',
		},
	},
})
