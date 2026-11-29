import { expect, test } from '@playwright/test';

test('home has title and description', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle(/PostUp/);
	await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /cafe/);
});

test('projects page hides hidden projects', async ({ page }) => {
	// Updates is the default tab and only lists projects that have an update (M1052).
	await page.goto('/projects?tab=browse');
	await expect(page.getByText('HIDDEN-E2E-PROJECT')).toHaveCount(0);
	await expect(page.getByText('Visible Seed Project')).toBeVisible();
});

test('theme override via ?theme=bold', async ({ page }) => {
	await page.goto('/?theme=bold');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'bold');
});

test('all four styles apply tokens', async ({ page }) => {
	const bgs = new Set<string>();
	for (const t of ['fresh', 'cozy', 'night', 'bold']) {
		await page.goto(`/login?theme=${t}`);
		await expect(page.locator('html')).toHaveAttribute('data-theme', t);
		// Theme CSS is applied with the client bundle, after data-theme is set.
		await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--pu-bg').trim())).not.toBe('');
		bgs.add(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
	}
	expect(bgs.size).toBe(4);
});

test('saved style persists across pages', async ({ page }) => {
	await page.goto('/login');
	await page.evaluate(() => localStorage.setItem('pu-theme', 'cozy'));
	await page.goto('/projects');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'cozy');
});
