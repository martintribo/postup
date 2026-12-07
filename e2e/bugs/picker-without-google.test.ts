import { expect, test } from '@playwright/test';
import postgres from 'postgres';

/**
 * Bug (staging, handback 008): with no Google browser key, or the widget failing to load, the
 * "Where are you?" sheet was a dead end. Nearby lists only cafes that have had a postup, and no
 * staging cafe has one, so it showed "Nearby" and "Search for where you are" with nothing to pick.
 * The sheet must still find any cafe in our own place table by name.
 */
// A random spot in rural Nevada, so no cafe within the 20-mile nearby radius has had a postup,
// like every cafe on staging. Random per run, so an earlier run's postup is never nearby.
const HERE = { latitude: 39 + Math.random() * 2, longitude: -117.5 + Math.random() * 2 };

test.use({ geolocation: HERE, permissions: ['geolocation'], viewport: { width: 390, height: 844 } });

test('with Google blocked, a cafe with no postup history can be found, posted at, and ended', async ({ page, context }) => {
	test.skip(process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
	const url = process.env.DATABASE_URL || '';
	expect(url.endsWith('/postup_test')).toBeTruthy();
	const sql = postgres(url, { max: 1, onnotice() {} });
	const t = Date.now();
	const cafe = `Quiet Corner ${t}`;
	// Earlier runs' cafes would count as "had a postup" nearby. Remove them (test rows only).
	const cleanup = async () => {
		await sql`delete from post where place_id in (select id from place where name like 'Quiet Corner %' and address = '1 Main St, Nevada')`;
		await sql`delete from place where name like 'Quiet Corner %' and address = '1 Main St, Nevada'`;
	};
	await cleanup();
	await sql`insert into place (name, address, latitude, longitude, category, created_at, updated_at)
		values (${cafe}, '1 Main St, Nevada', ${HERE.latitude + 0.0003}, ${HERE.longitude + 0.0003}, 'cafe', now(), now())`;

	// No Google at all: the Maps JS and Places widget never load.
	await context.route(/^https:\/\/(maps\.googleapis\.com|maps\.gstatic\.com|places\.googleapis\.com)\//, (r) => r.abort());

	await page.goto(`/auth/mock?id=picker-${t}&name=Picker`);
	const sheet = page.getByTestId('where-sheet');
	// With no cafe nearby the form opens the sheet by itself once location resolves.
	const openSheet = async () => {
		await page.goto('/post');
		await expect(page.getByTestId('where-field')).not.toContainText('Finding cafes');
		if (!(await sheet.isVisible())) await page.getByTestId('where-field').click();
		await expect(sheet).toBeVisible();
	};
	await openSheet();
	// Never an empty list with nothing to do: it says how to find a cafe.
	await expect(sheet.getByTestId('where-empty')).toContainText(/type (the|a) cafe's name/i);

	await sheet.getByTestId('where-search-input').fill('Quiet Corner');
	await sheet.getByRole('button', { name: new RegExp(cafe) }).click();
	await expect(page.getByTestId('where-field')).toContainText(cafe);

	await page.locator('input[name=activity]').fill('Posting without Google');
	await page.getByTestId('post-submit').click();
	await expect(page.getByTestId('posted')).toBeVisible();

	const [row] = await sql`select p.id, p.status, pl.name from post p join place pl on pl.id = p.place_id where p.activity = 'Posting without Google' and pl.name = ${cafe}`;
	expect(row.status).toBe('live');

	await page.getByTestId('manage').click();
	await expect(page.getByTestId('you-are-live')).toBeVisible();
	await page.getByRole('button', { name: 'End postup' }).click();
	await page.getByTestId('confirm-end').click();
	await expect.poll(async () => (await sql`select status from post where id = ${row.id}`)[0].status).toBe('ended');

	// A name nobody has saved says so instead of showing nothing.
	await openSheet();
	await page.getByTestId('where-search-input').fill('zzzz no such cafe');
	await expect(page.getByTestId('where-empty')).toContainText('No cafe called');
	await cleanup();
	await sql.end();
});
