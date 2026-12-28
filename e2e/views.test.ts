import { expect, request as pwRequest, test, type APIRequestContext } from '@playwright/test';
import postgres from 'postgres';
import { readHub } from '../scripts/verify/hub-env.mjs';

/**
 * Privacy-first page view counts (src/lib/server/views.ts). Playwright's own browser is
 * HeadlessChrome, which counts as a bot, so the rest of the suite adds nothing here; these tests
 * send a real browser user agent.
 */

const hub = readHub(process.cwd());
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
const UA =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DOC = {
	'user-agent': UA,
	accept: 'text/html,application/xhtml+xml',
	'sec-fetch-dest': 'document'
};

test.describe.configure({ mode: 'serial' });
test.afterAll(async () => {
	await sql`delete from page_view where path like '/u/view-e2e-%'`;
	await sql.end();
});

async function views(path: string): Promise<number> {
	const [row] = await sql<{ n: number }[]>`
		select coalesce(sum(count), 0)::int as n from page_view where day = (now() at time zone 'UTC')::date and path = ${path}`;
	return row.n;
}
const settle = () => new Promise((r) => setTimeout(r, 1200));

async function ctx(ua = UA): Promise<APIRequestContext> {
	return pwRequest.newContext({ baseURL: hub.testOrigin, userAgent: ua });
}

test('a page load counts once under its path, without the query string; nothing about the visitor is stored', async () => {
	const api = await ctx();
	const before = await views('/projects');
	const res = await api.get('/projects?sort=new&utm_source=x', { headers: DOC });
	expect(res.status()).toBe(200);
	await expect.poll(() => views('/projects')).toBe(before + 1);
	await settle();
	expect(await views('/projects')).toBe(before + 1);
	expect(await views('/projects?sort=new&utm_source=x')).toBe(0);
	const cols =
		await sql`select column_name from information_schema.columns where table_name in ('page_view', 'page_view_recent') order by 1`;
	expect(cols.map((c) => c.column_name).sort()).toEqual([
		'bucket',
		'count',
		'count',
		'day',
		'path'
	]);
	await api.dispose();
});

test('bots, the API, admin pages, JSON requests and 404s are not counted', async () => {
	const before = await views('/projects');
	const bot = await ctx('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
	expect(
		(await bot.get('/projects', { headers: { ...DOC, 'user-agent': 'Googlebot/2.1' } })).status()
	).toBe(200);
	await bot.dispose();
	const api = await ctx();
	await api.get('/projects', { headers: { ...DOC, accept: 'application/json' } });
	await api.get('/projects', { headers: { ...DOC, 'sec-purpose': 'prefetch' } });
	await api.get('/api/session', { headers: DOC });
	expect((await api.get('/admin/activity', { headers: DOC })).status()).toBe(404);
	await api.get('/u/view-e2e-missing-nobody', { headers: DOC });
	await settle();
	expect(await views('/projects')).toBe(before);
	expect(await views('/api/session')).toBe(0);
	expect(await views('/admin/activity')).toBe(0);
	await api.dispose();
});

test('the beacon counts a client-side navigation, skips bots and excluded paths, and is rate-limited', async () => {
	const t = Date.now();
	const path = `/u/view-e2e-${t}`;
	const api = await ctx();
	const beacon = (p: string, ua = UA) =>
		api.post('/api/views', { data: { path: p }, headers: { 'user-agent': ua } });
	expect((await beacon(`${path}?q=1`)).status()).toBe(204);
	await expect.poll(() => views(path)).toBe(1);
	expect((await beacon(path, 'curl/8.4.0')).status()).toBe(204);
	expect((await beacon('/api/session')).status()).toBe(204);
	expect((await beacon('/admin/activity')).status()).toBe(204);
	await settle();
	expect(await views(path)).toBe(1);
	expect(await views('/admin/activity')).toBe(0);

	// 60 a minute per IP: a burst well past that gets 429.
	let limited = 0;
	for (let i = 0; i < 130 && !limited; i++) {
		if ((await beacon(`${path}-burst`)).status() === 429) limited = i;
	}
	expect(limited).toBeGreaterThan(0);
	expect(limited).toBeLessThanOrEqual(121);
	await sql`delete from rate_bucket where key like 'ip:views.beacon:%'`;
	await api.dispose();
});

test('a real browser counts in-app navigations through the beacon', async ({ browser }) => {
	const context = await browser.newContext({ userAgent: UA });
	const page = await context.newPage();
	const before = await views('/projects');
	await page.goto(`${hub.testOrigin}/`);
	// Wait for the app to hydrate, so the click is a client-side navigation, not a page load.
	await page.waitForLoadState('networkidle');
	const sent = page.waitForRequest((r) => r.url().endsWith('/api/views') && r.method() === 'POST');
	await page.getByRole('link', { name: 'Projects' }).first().click();
	await expect(page).toHaveURL(/\/projects$/);
	expect(JSON.parse((await sent).postData() ?? '{}')).toEqual({ path: '/projects' });
	await expect.poll(() => views('/projects')).toBe(before + 1);
	await context.close();
});

test('only an admin sees the numbers', async ({ browser }) => {
	const anon = await ctx();
	expect((await anon.get('/api/admin/activity')).status()).toBe(404);
	await anon.dispose();
	const context = await browser.newContext({
		userAgent: UA,
		viewport: { width: 390, height: 844 }
	});
	const page = await context.newPage();
	await page.goto(
		`${hub.testOrigin}/auth/mock?id=admin-fixed&name=adminmock&next=/admin/activity%23views`
	);
	await expect(page.getByTestId('admin-activity')).toBeVisible();
	const data = await (await page.request.get('/api/admin/activity')).json();
	expect(data.views.day).toBeGreaterThan(0);
	expect(data.views.daily).toHaveLength(14);
	expect(data.views.top.some((v: { path: string }) => v.path === '/projects')).toBe(true);
	expect(data.views.alertPerHour).toBeNull();
	await expect(page.locator('#views .bars .bar')).toHaveCount(14);
	await expect(page.locator('#views')).toContainText('/projects');
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
	).toBeLessThanOrEqual(0);
	await context.close();
});
