// @ts-check

import preact from '@astrojs/preact'
import pwa from '@vite-pwa/astro'
import { defineConfig } from 'astro/config'
import unocss from 'unocss/astro'

export default defineConfig({
	integrations: [
		preact(),
		unocss(),
		pwa({
			registerType: 'autoUpdate',
			workbox: {
				globPatterns: ['**/*.{js,json,css,html,txt,svg,png,ico,webp,woff2,wasm}'],
			},
		}),
	],

	vite: {
		worker: {
			format: 'es',
		},
	},
})
