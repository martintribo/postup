import { expect, test } from '@playwright/test';
import postgres from 'postgres';

/**
 * A catalog cafe with no postup stays off the map and the lists.
 * Posting there, even a cancelled one, puts it on both. Neither call asks Mapbox for nearby cafes.
 */
test('a cafe shows on the map and lists only after a postup', async ({ page }) => {
	const sql = postgres(process.env.DATABASE_URL!);
	const gid = `history-m1055-${Date.now()}`;
	const name = `History Probe ${Date.now()}`;
	const day = new Date().toISOString().slice(0, 10);
	const [before] = await sql<{ n: number }[]>`
		select coalesce(max(n), 0)::int as n from paid_spend where provider = 'mapbox' and day = ${day}`;
	const [created] = await sql<{ id: number }[]>`
		insert into place (name, address, latitude, longitude, google_place_id, created_at, updated_at)
		values (${name}, 'probe', 33.9765, -118.4176, ${gid}, now(), now())
		returning id`;
	try {
		const hidden = await page.request.get('/api/places/nearby?lat=33.9765&lng=-118.4176');
		expect(hidden.status()).toBe(200);
		expect(hidden.headers()['x-postup-upstream']).toBe('0');
		const hiddenBody = (await hidden.json()) as { places: { id: number }[] };
		expect(hiddenBody.places.some((p) => p.id === created.id)).toBe(false);

		const picks = await page.request.get('/api/places');
		expect(picks.status()).toBe(200);
		const pickBody = (await picks.json()) as { places: { id: number }[] };
		expect(pickBody.places.some((p) => p.id === created.id)).toBe(false);

		const direct = await page.request.get(`/api/places/${created.id}`);
		expect(direct.status()).toBe(200);
		const directBody = (await direct.json()) as { place: { name: string } };
		expect(directBody.place.name).toBe(name);

		const catalog: string[] = [];
		page.on('request', (req) => {
			if (req.url().includes('/category/cafe')) catalog.push(req.url());
		});
		await page.goto('/places?q=zzzz-no-such-cafe');
		await expect(page.getByTestId('where-empty')).toHaveText('Search for where you are');
		await expect(page.getByTestId('cafe-pick')).toHaveCount(0);
		await page.goto('/places');
		await expect(page.getByTestId('where')).toBeVisible();
		await expect(page.getByText(name)).toHaveCount(0);
		await page.goto('/');
		await page.waitForTimeout(1500);
		expect(catalog).toEqual([]);
		await page.goto(`/places/${created.id}`);
		await expect(page.getByRole('heading', { name })).toBeVisible();

		await sql`
			insert into post (name, activity, location, latitude, longitude, hours, status, place_id, start_time, created_at)
			values ('Probe', 'history', ${name}, 33.9765, -118.4176, 1, 'cancelled', ${created.id}, now(), now())`;

		const shown = await page.request.get('/api/places/nearby?lat=33.9765&lng=-118.4176');
		expect(shown.status()).toBe(200);
		expect(shown.headers()['x-postup-upstream']).toBe('0');
		const shownBody = (await shown.json()) as { places: { id: number; name: string }[] };
		expect(shownBody.places.some((p) => p.id === created.id && p.name === name)).toBe(true);

		const picksAfter = await page.request.get('/api/places');
		expect(picksAfter.ok()).toBeTruthy();
		const picksAfterBody = (await picksAfter.json()) as { places: { id: number }[] };
		expect(picksAfterBody.places.some((p) => p.id === created.id)).toBe(true);

		const [after] = await sql<{ n: number }[]>`
			select coalesce(max(n), 0)::int as n from paid_spend where provider = 'mapbox' and day = ${day}`;
		expect(after.n).toBe(before.n);
	} finally {
		await sql`delete from post where place_id = ${created.id}`;
		await sql`delete from place where id = ${created.id}`;
		await sql.end();
	}
});
