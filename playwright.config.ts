import { defineConfig } from '@playwright/test'
import { env } from 'node:process'

export default defineConfig({
	fullyParallel: true,
	reporter: 'list',
	testDir: './test',
	testMatch: '**/*.e2e.ts',
	use: {
		baseURL: 'http://127.0.0.1:4321',
		browserName: 'chromium',
		reducedMotion: 'reduce',
	},
	webServer: {
		command: 'pnpm exec astro preview --host 127.0.0.1',
		env: { ASTRO_PREVIEW_BACKGROUND: '0' },
		reuseExistingServer: !env.CI,
		timeout: 30_000,
		url: 'http://127.0.0.1:4321',
	},
})
