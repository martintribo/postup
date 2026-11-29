import { expect, test } from '@playwright/test';

/**
 * Model flow through Home and browse, signed out, someone live (seeded Maya at Bean Theory):
 * arrive at /, open the Bean Theory cafe row, land on the cafe screen.
 *   FLOW_REPLAY=1 BASE_URL=http://127.0.0.1:15020 npx playwright test --config=playwright.hub.config.ts e2e/home-cafe.test.ts
 */
const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({ viewport: { width: viewport.width, height: viewport.height } });
		test('signed-out home opens the Bean Theory cafe', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			await page.goto('/');
			await expect(page.getByRole('link', { name: /Maya Chen/ })).toBeVisible();
			await page.getByTestId('week-cafe').filter({ hasText: 'Bean Theory' }).first().click();
			await expect(page.getByTestId('cafe-page')).toBeVisible();
			await expect(page.getByRole('heading', { name: 'Bean Theory' })).toBeVisible();
		});
	});
}
