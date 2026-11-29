import { expect, test } from '@playwright/test';

/**
 * Model flow `registered-visit` outcome `builds-project` (alias project-builder):
 * signed in, nobody they need to join → Projects → New → Create → project →
 * Update → Back → Post up for this → Post up → posted.
 *   FLOW_REPLAY=1 BASE_URL=http://127.0.0.1:15023 npx playwright test --config=playwright.hub.config.ts
 */
const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({ viewport: { width: viewport.width, height: viewport.height } });
		test('builds a project, then posts up for it', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			const name = `E2E Garden ${Date.now()}`;
			await page.goto('/auth/mock?id=e2e-builder&name=Ada%20Builder&next=/');
			await expect(page).toHaveURL(/\/$/);
			const nav = viewport.name === 'desktop' ? page.getByTestId('rail') : page.getByTestId('tabbar');
			await nav.getByRole('link', { name: 'Projects', exact: true }).click();
			await expect(page.getByTestId('projects-page')).toBeVisible();
			await page.getByTestId('new-project').filter({ visible: true }).click();
			await expect(page.getByTestId('project-new')).toBeVisible();
			await page.getByLabel('Name').fill(name);
			await page.getByLabel('One line').fill('A tiny test project');
			await page.getByTestId('create-project').click();
			await expect(page.getByTestId('project-page')).toBeVisible();
			await expect(page.getByRole('heading', { name })).toBeVisible();
			await page.getByTestId('update').filter({ visible: true }).click();
			await expect(page.getByTestId('project-update')).toBeVisible();
			await page.getByRole('link', { name: 'Back' }).click();
			await expect(page.getByTestId('project-page')).toBeVisible();
			await page
				.locator('[data-testid="post-up-for-this"], [data-testid="post-up"]')
				.filter({ visible: true })
				.first()
				.click();
			await expect(page.getByTestId('project-attach')).toBeVisible();
			await page.locator('.chips .chip').first().click();
			await page.getByTestId('post-up-submit').click();
			await expect(page.getByTestId('posted')).toBeVisible();
			await expect(page.getByText("You're posted up")).toBeVisible();
		});
	});
}
