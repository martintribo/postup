import { expect, test, type Page } from '@playwright/test';

/**
 * Martin: he posts up, opens the map, and Home still says nobody is posted up.
 * A fresh grant at the launch cafe does show the postup. The miss is a precise
 * cookie left far from the device: Home keeps that center, /post uses the
 * current fix, and the 200-mile live filter drops the new row. myLive is set;
 * the empty screen does not draw it or a pin.
 */
const LAUNCH = { latitude: 33.9765, longitude: -118.4176 };
const FAR = { latitude: 45.5, longitude: -110.5 };

const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

async function signIn(page: Page, id: string) {
	await page.goto(`/auth/mock?id=${encodeURIComponent(id)}&name=Own%20Post`);
}

async function postUp(page: Page, activity: string) {
	await page.goto('/post');
	const where = page.getByTestId('where-field');
	await expect(where).toBeVisible({ timeout: 15_000 });
	await expect(where).not.toContainText('Finding cafes', { timeout: 15_000 });
	if ((await where.innerText()).includes('Pick a cafe')) {
		await where.click();
		await page.getByTestId('where-sheet').getByRole('button', { name: /Bean Theory/ }).first().click();
	}
	await page.locator('input[name=activity]').fill(activity);
	await page.getByTestId('post-submit').click();
	await expect(page.getByTestId('posted')).toBeVisible({ timeout: 15_000 });
}

async function expectOwnPostOnHome(page: Page, activity: string) {
	await page.goto('/?mode=live');
	const bar = page.getByTestId('live-bar');
	await expect(bar).toBeVisible({ timeout: 20_000 });
	await expect(bar).toContainText(activity);
	await expect(page.getByTestId('empty-area')).toHaveCount(0);
	await expect(page.locator('.pu-live-pin').first()).toBeVisible({ timeout: 15_000 });
	const home = await page.evaluate(async () => {
		const res = await fetch('/api/home');
		return res.json() as Promise<{
			myLive: { id: number; activity: string } | null;
			pins: { id: number }[];
		}>;
	});
	expect(home.myLive?.activity).toBe(activity);
	expect(home.pins.some((pin) => pin.id === home.myLive?.id)).toBe(true);
}

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({ viewport: { width: viewport.width, height: viewport.height } });

		test('a postup at the launch cafe shows on Home', async ({ page, context }) => {
			await context.grantPermissions(['geolocation']);
			await context.setGeolocation(LAUNCH);
			const activity = `Own launch ${viewport.name} ${Date.now()}`;
			await signIn(page, `own-launch-${viewport.name}-${Date.now()}`);
			await postUp(page, activity);
			await expectOwnPostOnHome(page, activity);
		});

		test('a live postup still shows when the saved center stays far away', async ({ page, context }) => {
			await context.grantPermissions(['geolocation']);
			await context.setGeolocation(LAUNCH);
			const activity = `Own parked ${viewport.name} ${Date.now()}`;
			await signIn(page, `own-parked-${viewport.name}-${Date.now()}`);
			await postUp(page, activity);
			const saved = await page.request.post('/api/location', {
				data: { latitude: FAR.latitude, longitude: FAR.longitude }
			});
			expect(saved.ok()).toBeTruthy();
			await context.setGeolocation(FAR);
			await page.goto('/');
			const bar = page.getByTestId('live-bar');
			await expect(bar).toBeVisible({ timeout: 15_000 });
			await expect(bar).toContainText(activity);
			await expect(page.getByTestId('empty-area')).toHaveCount(0);
			await expect(page.getByRole('tab', { name: 'Live' })).toBeVisible();
			await expect(page.getByRole('tab', { name: 'Building' })).toBeVisible();
			const pin = page.locator('.pu-live-pin').first();
			await expect(pin).toBeVisible({ timeout: 15_000 });
			const box = await pin.boundingBox();
			const vp = page.viewportSize();
			expect(box).not.toBeNull();
			expect(vp).not.toBeNull();
			expect(box!.x).toBeGreaterThanOrEqual(0);
			expect(box!.x).toBeLessThan(vp!.width);
			expect(box!.y).toBeGreaterThanOrEqual(0);
			expect(box!.y).toBeLessThan(vp!.height);
		});

		test('a postup still shows when the saved location is far from the device', async ({ page, context }) => {
			await context.grantPermissions(['geolocation']);
			await context.setGeolocation(FAR);
			await signIn(page, `own-stale-${viewport.name}-${Date.now()}`);
			await page.goto('/');
			await expect(page.getByTestId('empty-area')).toContainText("Nobody's posted up", { timeout: 20_000 });
			await context.setGeolocation(LAUNCH);
			const activity = `Own stale ${viewport.name} ${Date.now()}`;
			await postUp(page, activity);
			await expectOwnPostOnHome(page, activity);
		});
	});
}
