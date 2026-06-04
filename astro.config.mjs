// @ts-check

import preact from '@astrojs/preact'
import { defineConfig } from 'astro/config'
import unocss from 'unocss/astro'

export default defineConfig({
	integrations: [preact(), unocss()],
})
