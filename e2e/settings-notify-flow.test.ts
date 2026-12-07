import { expect, test } from '@playwright/test';

/**
 * Model flow `settings-notify` (design/mockups/model/flows/settings-notify.toml):
 * a signed-in person opens Settings, the notify toggles stick, and Sign out lands on Home.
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
		test('settings: toggles stick, sign out returns home', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			const id = `notify-${viewport.name}-${Date.now()}`;
			await page.goto(`/auth/mock?id=${id}&name=Notify%20Flow`);
			await page.goto('/settings');
			await expect(page.getByTestId('settings')).toBeVisible();
			await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
			const follows = page.getByRole('checkbox', { name: 'People you follow post up' });
			// The toggle saves in the background. Reload only after the save has landed, or the
			// reload's read can win the race on a slow database (neon-http, verifier 6f29637).
			const saved = page.waitForResponse((r) => r.url().endsWith('/api/me') && r.request().method() === 'PATCH');
			await follows.check();
			await expect(follows).toBeChecked();
			expect((await saved).ok()).toBeTruthy();
			await page.reload();
			await expect(page.getByRole('checkbox', { name: 'People you follow post up' })).toBeChecked();
			await page.getByRole('button', { name: 'Sign out' }).click();
			await expect(page).toHaveURL(/\/$/);
			await expect(page.getByTestId('settings')).toHaveCount(0);
			const session = await page.request.get('/api/session');
			expect((await session.json()).user).toBeNull();
		});
	});
}
