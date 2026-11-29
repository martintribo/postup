import { expect, test } from '@playwright/test';

/**
 * Model flow `registered-visit`, way in "joins someone live":
 * Home → postup → Join → joined → Directions → Cancel back on joined.
 * Signed-in, open join. Run against a seeded hub server with mock auth:
 *   OAUTH_MOCK=1 FLOW_REPLAY=1 npx playwright test --config=playwright.hub.config.ts
 */
const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({ viewport: { width: viewport.width, height: viewport.height } });
		test('registered visit: join a live postup and open directions', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			test.skip(process.env.OAUTH_MOCK !== '1', 'server and runner need OAUTH_MOCK=1');
			const id = `flow-${viewport.name}-${Date.now()}`;
			await page.goto(`/auth/mock?id=${id}&name=${encodeURIComponent('Sam Rivera')}`);
			await page.goto('/');
			const row = page.getByRole('link', { name: /Maya Chen/ });
			await expect(row).toBeVisible();
			await row.click();
			await expect(page.getByTestId('postup-page')).toBeVisible();
			await page.getByTestId('join').click();
			await expect(page.getByTestId('joined')).toBeVisible();
			await page.getByTestId('directions').click();
			await expect(page.getByTestId('sheet-dirs')).toBeVisible();
			await page.getByTestId('sheet-dirs').getByRole('button', { name: 'Cancel' }).click();
			await expect(page.getByTestId('sheet-dirs')).toHaveCount(0);
			await expect(page.getByTestId('joined')).toBeVisible();
		});
	});
}
