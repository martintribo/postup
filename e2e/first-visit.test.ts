import { expect, test } from '@playwright/test';

/**
 * Model flow `first-visit` (design/mockups/model/flows/first-visit.toml), signed-out branch:
 * arrive at /, tap Maya's live row, land on her postup, Join is locked.
 * Run against a seeded hub server:
 *   FLOW_REPLAY=1 npx playwright test --config=playwright.hub.config.ts
 */
const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({ viewport: { width: viewport.width, height: viewport.height } });
		test('first visit: signed-out newcomer opens a live postup', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			await page.goto('/');
			const row = page.getByRole('link', { name: /Maya Chen/ });
			await expect(row).toBeVisible();
			await row.click();
			await expect(page.getByTestId('postup-page')).toBeVisible();
			await expect(page.getByTestId('join')).toBeVisible();
			await expect(page.getByTestId('join')).toContainText('Join');
		});
	});
}
