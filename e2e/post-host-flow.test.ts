import { expect, test, type Page } from '@playwright/test';

/**
 * Model flow `registered-visit` outcome `post` (segment `post-now`), final phase:
 * a signed-in person opens Post up, the nearest cafe is filled in, Post up, then You're posted up.
 * The next tap (Manage postup) lands on You're live.
 * A second case replays `already-posted`: the same account cannot open a second live postup.
 *
 *   FLOW_REPLAY=1 BASE_URL=http://127.0.0.1:15022 npx playwright test --config=playwright.hub.config.ts
 */
const LAUNCH = { latitude: 33.9765, longitude: -118.4176 };

const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

async function signIn(page: Page, id: string) {
	await page.goto(`/auth/mock?id=${id}&name=Post%20Host`);
}

async function postUp(page: Page) {
	await page.goto('/post');
	const where = page.getByTestId('where-field');
	await expect(where).toContainText(/Bean Theory|Pick a cafe/, { timeout: 15_000 });
	if ((await where.innerText()).includes('Pick a cafe')) {
		await where.click();
		await page.getByTestId('where-sheet').getByRole('button', { name: /Bean Theory/ }).click();
	}
	await page.locator('input[name=activity]').fill('Sketching the walkthrough');
	await page.getByTestId('post-submit').click();
}

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({
			viewport: { width: viewport.width, height: viewport.height },
			geolocation: LAUNCH,
			permissions: ['geolocation']
		});

		test('post-now: signed-in poster goes live at the nearest cafe', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			await signIn(page, `post-now-${viewport.name}-${Date.now()}`);
			await postUp(page);
			await expect(page.getByTestId('posted')).toBeVisible();
			await expect(page.getByRole('heading', { name: "You're posted up" })).toBeVisible();
			await page.getByTestId('manage').click();
			await expect(page.getByTestId('you-are-live')).toBeVisible();
		});

		test('too-far: a cafe miles away is refused', async ({ page, context }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			await context.setGeolocation({ latitude: 34.05, longitude: -118.25 });
			await context.grantPermissions(['geolocation']);
			await signIn(page, `post-far-${viewport.name}-${Date.now()}`);
			await page.goto('/post');
			await page.getByTestId('where-field').click();
			await page.getByTestId('where-sheet').getByRole('button', { name: /Bean Theory/ }).first().click();
			await page.locator('input[name=activity]').fill('Too far away');
			await page.getByTestId('post-submit').click();
			await expect(page.getByTestId('post-far')).toBeVisible();
			await expect(page.getByRole('heading', { name: "You're too far away" })).toBeVisible();
			await page.getByTestId('pick-nearby').click();
			await expect(page.getByTestId('where-sheet')).toBeVisible();
		});

		test('already-posted: a second Post up shows the live one', async ({ page }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			await signIn(page, `post-already-${viewport.name}-${Date.now()}`);
			await postUp(page);
			await expect(page.getByTestId('posted')).toBeVisible();
			await page.goto('/post');
			await page.locator('input[name=activity]').fill('Another one');
			await page.getByTestId('post-submit').click();
			await expect(page.getByTestId('post-already')).toBeVisible();
			await expect(page.getByRole('heading', { name: "You're already posted up" })).toBeVisible();
			await page.getByTestId('view-postup').click();
			await expect(page.getByTestId('you-are-live')).toBeVisible();
		});
	});
}
