import { expect, request as pwRequest, test, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { readHub } from '../scripts/verify/hub-env.mjs';

/**
 * Project covers: an agent drafts a project with a cover and an update with a photo; once approved
 * the cover shows on home (with the update card), the project page, the list and the profile. The
 * owner can switch the cover to an update photo or clear it. Bad cover URLs are refused.
 */

const hub = readHub(process.cwd());
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
test.describe.configure({ mode: 'serial' });
test.skip(() => process.env.OAUTH_MOCK !== '1', 'needs mock oauth');

const t = Date.now();
const square = readFileSync('e2e/fixtures/media/square.png');
const photo = readFileSync('e2e/fixtures/media/photo-plain.jpg');
// A spot nobody else posts from, so this project is the nearest one on home.
const lat = 12 + (t % 1000) / 10000;
const lng = 45 + (t % 777) / 10000;
let page: Page;
let api: APIRequestContext;
let username = '';
let userId = '';
let projectId = 0;
let coverUrl = '';
let photoUrl = '';

async function upload(bytes: Buffer, contentType: string): Promise<string> {
	const ticket = await (await api.post('/api/agent/media', { data: { filename: 'f', contentType, size: bytes.length } })).json();
	const put = await api.fetch(ticket.upload.url, { method: 'PUT', headers: ticket.upload.headers, data: bytes });
	expect(put.status()).toBe(200);
	return ticket.url as string;
}

test.afterAll(async () => {
	await api?.dispose();
	await sql`delete from post where activity = ${'cover session ' + t}`;
	// Keep carried-over test databases tidy: lists cap at 60 and rank projects with a cafe first.
	await sql`update project set hidden = true where name = ${'Covered ' + t}`;
	await sql`delete from place where name = ${'Cover Cafe ' + t}`;
	await sql.end();
});

test('an agent drafts a project with a cover; the review shows it and approving keeps it', async ({ browser }) => {
	page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
	const id = `cover-${t}`;
	await page.goto(`${hub.testOrigin}/auth/mock?id=${id}&name=${encodeURIComponent(`Cover Owner ${t}`)}&next=/projects`);
	[{ username, user_id: userId }] = await sql<{ username: string; user_id: string }[]>`
		select u.username, u.id as user_id from oauth_account a join "user" u on u.id = a.user_id where a.provider_user_id = ${id}`;
	const { token } = await (await page.request.post('/api/agent/tokens', { data: { scope: 'projects' } })).json();
	api = await pwRequest.newContext({ baseURL: hub.testOrigin, extraHTTPHeaders: { authorization: `Bearer ${token}` } });

	const bad = await api.post('/api/agent/projects', { data: { name: `Bad ${t}`, cover: { url: 'https://example.com/x.png' } } });
	expect(bad.status()).toBe(400);
	expect((await bad.json()).error).toMatch(/cover/);

	coverUrl = await upload(square, 'image/png');
	photoUrl = await upload(photo, 'image/jpeg');
	const made = await api.post('/api/agent/projects', {
		data: { name: `Covered ${t}`, type: 'art', shortDescription: 'A project with a cover', description: 'Line one of the story.\nLine two.\nLine three.\nLine four.', cover: { url: coverUrl, alt: 'Square logo' } }
	});
	expect(made.status(), await made.text()).toBe(202);
	const draftId = (await made.json()).draft.id as number;
	const up = await api.post(`/api/agent/drafts/${draftId}/updates`, {
		data: { body: `Shipped the cover build ${t}`, occurredAt: new Date().toISOString(), media: [{ url: photoUrl, alt: 'Screenshot' }] }
	});
	expect(up.status()).toBe(202);

	await page.goto(`/drafts/d${draftId}`);
	await expect(page.getByTestId('cover-preview')).toHaveAttribute('src', coverUrl);
	await expect(page.getByTestId('cover-choice')).toHaveCount(1);
	await page.getByTestId('approve-group').click();
	await expect(page.getByTestId('project-draft-done')).toHaveAttribute('data-status', 'applied');
	const [p] = await sql<{ id: number; cover_media: { url: string; alt: string; width: number } }[]>`
		select id, cover_media from project where name = ${`Covered ${t}`}`;
	expect(p.cover_media).toMatchObject({ url: coverUrl, alt: 'Square logo', width: 800 });
	projectId = p.id;
});

test('home shows the project with its cover, description and newest update card', async () => {
	const [pl] = await sql<{ id: number }[]>`insert into place (name, address, latitude, longitude, created_at, updated_at)
		values (${'Cover Cafe ' + t}, 'x', ${lat}, ${lng}, now(), now()) returning id`;
	await sql`insert into post (name, activity, location, latitude, longitude, hours, created_at, start_time, ends_at, status, place_id, user_id, project_id)
		values (${username}, ${'cover session ' + t}, 'Cover Cafe', ${lat}, ${lng}, 2, now() - interval '2 days', now() - interval '2 days', now() - interval '2 days' + interval '2 hours', 'ended', ${pl.id}, ${userId}, ${projectId})`;
	await page.goto(`/?lat=${lat}&lng=${lng}&mode=building`);
	const card = page.locator(`[data-testid="home-project"][data-project-id="${projectId}"]`);
	await expect(card).toBeVisible();
	await expect(card.getByTestId('home-project-cover')).toHaveAttribute('src', coverUrl);
	await expect(card.getByTestId('home-project-cover')).toHaveAttribute('alt', 'Square logo');
	await expect(card.getByTestId('home-project-about')).toContainText('Line one of the story.');
	await expect(card.getByTestId('update-card')).toContainText(`Shipped the cover build ${t}`);
	await expect(card.getByTestId('update-image')).toHaveAttribute('src', photoUrl);
	// Only the first picture on the page loads eagerly.
	await expect(card.getByTestId('home-project-cover')).toHaveAttribute('loading', 'eager');
	await expect(card.getByTestId('update-image')).toHaveAttribute('loading', 'lazy');
});

test('each project is one row that scrolls sideways: six updates, then See all; keys and arrows scroll it', async () => {
	for (let n = 1; n <= 6; n++) {
		const r = await page.request.post(`/api/projects/${projectId}/updates`, { data: { pitch: `Row update ${n}`, notes: `Row update ${n} ${t}` } });
		expect(r.status(), await r.text()).toBeLessThan(300);
	}
	await page.goto(`/?lat=${lat}&lng=${lng}&mode=building`);
	const row = page.locator(`[data-testid="home-project"][data-project-id="${projectId}"] [data-testid="home-row"]`);
	await expect(row.getByTestId('home-row-card')).toHaveCount(6);
	await expect(row.getByTestId('home-row-more')).toContainText('See all 7 updates');
	await expect(row.getByTestId('home-row-card').first()).toContainText('Row update 6');
	// Cards keep a fixed width on desktop and the row overflows sideways.
	const box = await row.getByTestId('home-row-card').first().boundingBox();
	expect(Math.round(box!.width)).toBe(340);
	expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

	await row.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
	const afterKey = await row.evaluate((el) => el.scrollLeft);
	await row.hover();
	const next = page.locator(`[data-testid="home-project"][data-project-id="${projectId}"] [data-testid="home-row-next"]`);
	await expect(next).toBeVisible();
	await next.click();
	await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(afterKey + 100);
	// The page itself still scrolls vertically.
	await page.mouse.wheel(0, 400);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
	await row.getByTestId('home-row-more').click();
	await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`));
});

test('the project page, the list and the profile use the cover', async () => {
	await page.goto(`/projects/${projectId}`);
	await expect(page.getByTestId('project-cover')).toHaveAttribute('src', coverUrl);
	await page.goto(`/u/${username}`);
	await expect(page.getByTestId('profile-project').first().getByTestId('project-thumb')).toHaveAttribute('src', coverUrl);
	const list = await (await page.request.get('/api/projects?filter=mine')).json();
	expect(list.cards.find((c: { id: number }) => c.id === projectId)).toMatchObject({ cover: coverUrl, coverAlt: 'Square logo' });
});

test('the owner switches the cover to an update photo, then clears it', async () => {
	await page.goto(`/projects/${projectId}/edit`);
	await page.getByTestId('cover-choice').first().click();
	await page.getByTestId('save-project-edit').click();
	await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`));
	await expect(page.getByTestId('project-cover')).toHaveAttribute('src', photoUrl);

	await page.goto(`/projects/${projectId}/edit`);
	await page.getByTestId('cover-clear').click();
	await expect(page.getByTestId('cover-state')).toContainText("showing the newest update's picture");
	await page.getByTestId('save-project-edit').click();
	await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`));
	const [p] = await sql<{ cover_media: unknown }[]>`select cover_media from project where id = ${projectId}`;
	expect(p.cover_media).toBeNull();
	// Falls back to the newest update's picture.
	await expect(page.getByTestId('project-cover')).toHaveAttribute('src', photoUrl);
	await page.goto(`/u/${username}`);
	await expect(page.getByTestId('profile-project').first().getByTestId('project-thumb')).toHaveAttribute('src', photoUrl);

	const other = await page.request.patch(`/api/projects/1`, { data: { cover: null } });
	expect([403, 404]).toContain(other.status());
});
