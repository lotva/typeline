import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function expectNoAxeErrors(page: Page) {
	const { violations } = await new AxeBuilder({ page }).analyze()

	const contrastWarnings = violations.filter(({ id }) => id === 'color-contrast')

	for (const { nodes } of contrastWarnings) {
		const samples = nodes
			.slice(0, 5)
			.map(({ any, target }) => `${target.join(' ')}: ${any[0]?.message}`)
		console.warn(`[a11y warning] color-contrast (${nodes.length} affected):\n${samples.join('\n')}`)
	}

	const summary = violations
		.filter(({ id }) => id !== 'color-contrast')
		.map(({ id, impact, nodes }) => ({
			affected: nodes.length,
			id,
			impact,
			samples: nodes.slice(0, 5).map(({ any, target }) => ({
				message: any[0]?.message,
				target: target.join(' '),
			})),
		}))

	expect(summary).toEqual([])
}

test('the start screen has no axe errors', async ({ page }) => {
	await page.goto('/')
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

	await expectNoAxeErrors(page)
})

test('the font editor has no axe errors in its available tabs', async ({ page }) => {
	await page.goto('/')
	await page.getByRole('button', { name: 'Martian Mono' }).click()

	const charactersTab = page.getByRole('tab', { name: 'Characters' })
	await expect(charactersTab).toBeVisible({ timeout: 30_000 })
	await expect(charactersTab).toHaveAttribute('aria-selected', 'true')
	await page.getByRole('tablist').evaluate(async (tablist) => {
		const editor = tablist.closest('section')
		if (!editor) return

		await Promise.all(editor.getAnimations().map((animation) => animation.finished))
	})
	await expectNoAxeErrors(page)

	for (const name of ['Layout features', 'Variable axes', 'Export']) {
		const tab = page.getByRole('tab', { name })
		if (!(await tab.isVisible())) continue

		await tab.click()
		await expect(tab).toHaveAttribute('aria-selected', 'true')
		await expectNoAxeErrors(page)
	}
})
