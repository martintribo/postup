import { expect, test } from '@playwright/test';

test('offline banner, friendly 404, style picker', async ({ page, context }) => {
	await page.goto('/projects');
	await expect(page.getByTestId('projects-page')).toBeVisible();
	await context.setOffline(true);
	await expect(page.getByTestId('offline')).toBeVisible();
	await context.setOffline(false);
	await expect(page.getByTestId('offline')).toHaveCount(0);

	// The postup screen is a client route, so the shell is 200 and the API carries the 404.
	expect((await page.request.get('/api/postups/99999999')).status()).toBe(404);
	await page.goto('/postups/99999999');
	await expect(page.getByTestId('error-page')).toContainText("This isn't here anymore");

	await page.goto('/style');
	// The picker is in the first HTML paint; the click handler arrives with the client bundle.
	await expect(async () => {
		await page.getByTestId('pick-bold').click();
		expect(await page.evaluate(() => localStorage.getItem('pu-theme'))).toBe('bold');
	}).toPass();
	await page.goto('/projects');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'bold');
});
