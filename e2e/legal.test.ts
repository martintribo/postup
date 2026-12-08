import { expect, test } from '@playwright/test';

/** Google's OAuth consent screen needs a public privacy policy and terms, linked from the home page. */
test.describe('privacy and terms (signed out)', () => {
	test('both pages render without a session', async ({ page }) => {
		const privacy = await page.goto('/privacy');
		expect(privacy?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
		await expect(page.getByTestId('privacy')).toContainText("We don't sell");
		await expect(page.getByTestId('privacy')).toContainText('Delete account');

		const terms = await page.goto('/terms');
		expect(terms?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible();
		await expect(page.getByTestId('terms')).toContainText('Governing law');
		await expect(page.getByTestId('tabbar')).toHaveCount(0);
	});

	test('neither page names a person', async ({ page }) => {
		for (const path of ['/privacy', '/terms']) {
			await page.goto(path);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			const html = await page.content();
			expect(html, path).not.toMatch(/martin|tribo/i);
		}
	});

	test('home links to both, and the pages link to each other', async ({ page }) => {
		// Phone: under the home sheet. Desktop has them in the rail instead (next test).
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/');
		const links = page.getByTestId('legal-links');
		await expect(links.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
		await links.getByRole('link', { name: 'Privacy' }).click();
		await expect(page).toHaveURL(/\/privacy$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
		await page.getByTestId('privacy').getByRole('link', { name: 'Terms of Service' }).click();
		await expect(page).toHaveURL(/\/terms$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible();
	});

	test('the sign-in sheet and settings link to both', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/');
		const rail = page.getByTestId('rail-legal');
		await expect(rail.getByRole('link', { name: 'Privacy' })).toBeVisible();
		await expect(rail.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
		// The rail's Sign in link opens the sheet over the page once the client has loaded.
		await expect(async () => {
			await page.getByTestId('rail').getByRole('link', { name: 'Profile' }).click();
			await expect(page.getByTestId('signin-sheet')).toBeVisible({ timeout: 1000 });
		}).toPass();
		const legal = page.getByTestId('signin-legal');
		await expect(legal).toContainText('By continuing you agree to the Terms and Privacy Policy');
		await expect(legal.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
		await expect(legal.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');

		await page.goto('/settings');
		const about = page.getByTestId('about');
		await expect(about.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
		await expect(about.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');

		await page.goto('/login');
		await expect(page.getByTestId('legal-links').getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
	});
});
