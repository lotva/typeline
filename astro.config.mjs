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
			registerType: 'prompt',
			workbox: {
				globPatterns: ['**/*.{bin,css,html,js,json,png,svg,txt,wasm,webp,woff2}'],
			},
		}),
	],

	vite: {
		worker: {
			format: 'es',
		},
	},
})
