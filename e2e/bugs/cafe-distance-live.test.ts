import { expect, test } from '@playwright/test';
import postgres from 'postgres';

/**
 * Bug (staging 011): the cafe page header said "7.6 mi" while the device was at the cafe. The
 * server measured from the stored location cookie (or the IP guess), not the live position.
 * With location already allowed, the header must use where the device is now.
 */
test('the cafe page distance uses the live device position, not an old saved location', async ({ page, context }) => {
	const url = process.env.DATABASE_URL || '';
	expect(url.endsWith('/postup_test')).toBeTruthy();
	const sql = postgres(url, { max: 1, onnotice() {} });
	const [cafe] = await sql<{ id: number; latitude: number; longitude: number }[]>`
		select id, latitude, longitude from place where google_place_id = 'seed-bean-theory'`;
	await sql.end();

	await context.grantPermissions(['geolocation']);
	await context.setGeolocation({ latitude: cafe.latitude, longitude: cafe.longitude });
	// A saved location about 7.5 miles north, like a cookie left from earlier in the day.
	const origin = new URL(test.info().project.use.baseURL!).origin;
	await context.addCookies([
		{
			name: 'user-location',
			value: JSON.stringify({ latitude: cafe.latitude + 0.11, longitude: cafe.longitude }),
			url: origin,
			httpOnly: true,
			sameSite: 'Lax'
		}
	]);

	await page.goto(`/places/${cafe.id}`);
	await expect(page.getByTestId('cafe-page')).toBeVisible();
	await expect(page.getByTestId('cafe-distance')).toHaveText('Here');
});
