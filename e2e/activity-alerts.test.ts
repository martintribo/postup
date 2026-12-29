import { createServer, type Server } from 'node:http';
import { expect, request as pwRequest, test, type APIRequestContext } from '@playwright/test';
import postgres from 'postgres';
import { alertEnv, readHub } from '../scripts/verify/hub-env.mjs';

/**
 * Operator alerts (docs/activity-alerts.md) against a fake ntfy. The test server always runs with
 * NTFY_URL pointing here and NTFY_TOPIC=postup-e2e (scripts/verify/hub-env.mjs); this file is the
 * only one that listens. With NTFY_TOPIC unset nothing is sent: src/lib/server/alerts.spec.ts.
 * Pushes carry kinds and counts only; usernames and text appear only on /admin/activity.
 */

type Got = {
	topic: string;
	title: string;
	priority: number;
	tags: string;
	click: string;
	body: string;
	auth: string;
};

const hub = readHub(process.cwd());
const { NTFY_TOPIC, CRON_SECRET } = alertEnv(hub);
const got: Got[] = [];
let server: Server;
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
const SURGES = ['signups', 'posts', 'user-writes'];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
	server = createServer((req, res) => {
		let body = '';
		req.setEncoding('utf8');
		req.on('data', (c) => (body += c));
		req.on('end', () => {
			const u = new URL(req.url ?? '/', 'http://fake');
			got.push({
				topic: decodeURIComponent(u.pathname.slice(1)),
				title: u.searchParams.get('title') ?? '',
				priority: Number(u.searchParams.get('priority')),
				tags: u.searchParams.get('tags') ?? '',
				click: u.searchParams.get('click') ?? '',
				body,
				auth: String(req.headers.authorization ?? '')
			});
			res.writeHead(200, { 'content-type': 'application/json' }).end('{"id":"fake"}');
		});
	});
	await new Promise<void>((ok, fail) =>
		server.once('error', fail).listen(hub.ntfyPort, '127.0.0.1', ok)
	);
});

test.afterAll(async () => {
	await sql`delete from rate_bucket where key like 'alert:%'`;
	await sql.end();
	await new Promise((ok) => server.close(ok));
});

/** Mark every urgent kind as just sent, so only the one a test reopens can fire. */
async function holdSurges(except?: string) {
	for (const kind of SURGES) {
		const key = `alert:surge:${kind}`;
		if (kind === except) await sql`delete from rate_bucket where key = ${key}`;
		else
			await sql`insert into rate_bucket (key, count, window_start) values (${key}, 1, now())
				on conflict (key) do update set window_start = now()`;
	}
}

/** A new signed-in user in its own cookie jar (signing in while signed in links accounts instead). */
async function newUser(
	id: string,
	name: string
): Promise<{ api: APIRequestContext; username: string }> {
	const api = await pwRequest.newContext({ baseURL: hub.testOrigin });
	const res = await api.get(
		`/auth/mock?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`
	);
	expect(res.ok()).toBeTruthy();
	const [row] = await sql<{ username: string }[]>`
		select u.username from oauth_account a join "user" u on u.id = a.user_id where a.provider_user_id = ${id}`;
	expect(row?.username).toBeTruthy();
	return { api, username: row.username };
}

const titled = (title: string) => got.filter((g) => g.title === title);
const settle = () => new Promise((r) => setTimeout(r, 1500));

/** Nothing a person typed or is called may reach ntfy. */
function expectNothingPrivate(secrets: string[]) {
	expect(got.length).toBeGreaterThan(0);
	for (const g of got) {
		const text = `${g.title}\n${g.body}\n${g.click}\n${g.tags}`.toLowerCase();
		for (const s of secrets) expect(text).not.toContain(s.toLowerCase());
		expect(g.body).not.toContain('@');
		expect(g.click.startsWith('https://postup.now/admin/activity#')).toBe(true);
	}
}

test('a signup sends one quiet push with a count, no name, linking to the admin page', async () => {
	await holdSurges();
	got.length = 0;
	const t = Date.now();
	const { api, username } = await newUser(`alert-one-${t}`, `Alert One ${t}`);
	await expect.poll(() => titled('New signup').length).toBe(1);
	await settle();
	expect(titled('New signup')).toHaveLength(1);
	const [p] = titled('New signup');
	expect(p).toMatchObject({
		topic: NTFY_TOPIC,
		priority: 2,
		tags: 'wave',
		auth: '',
		click: 'https://postup.now/admin/activity#recent'
	});
	expect(p.body).toMatch(/^\d+ signups? in the last 24 hours\.$/);
	expect(got.filter((g) => g.priority === 5)).toHaveLength(0);
	expectNothingPrivate([username, `Alert One ${t}`, `alert-one-${t}`]);
	await api.dispose();
});

test('a burst of signups sends one urgent push, not one per signup', async () => {
	await holdSurges('signups');
	got.length = 0;
	const t = Date.now();
	const users = [];
	for (let i = 0; i < 6; i++) users.push(await newUser(`alert-burst-${t}-${i}`, `Burst ${i} ${t}`));
	await expect.poll(() => titled('New signup').length).toBe(6);
	await expect.poll(() => titled('Signup surge').length).toBe(1);
	await settle();
	const urgent = got.filter((g) => g.priority === 5);
	expect(urgent).toHaveLength(1);
	expect(urgent[0]).toMatchObject({
		title: 'Signup surge',
		tags: 'rotating_light',
		topic: NTFY_TOPIC,
		click: 'https://postup.now/admin/activity#counts'
	});
	expect(urgent[0].body).toMatch(/^Signup surge: \d+ in the last hour \(alert above 5\)\.$/);
	expectNothingPrivate(users.flatMap((u, i) => [u.username, `Burst ${i} ${t}`]));
	for (const u of users) await u.api.dispose();
});

test('one account writing fast sends one urgent push that does not name it', async () => {
	await holdSurges('user-writes');
	got.length = 0;
	const t = Date.now();
	const { api, username } = await newUser(`alert-fast-${t}`, `Fast ${t}`);
	for (let i = 0; i < 11; i++) {
		const res = await api.post('/api/projects', {
			data: { name: `Alert project ${t} ${i}`, shortDescription: `secret pitch ${t} ${i}` }
		});
		expect(res.status()).toBe(201);
	}
	await expect.poll(() => titled('New project').length).toBe(11);
	await expect.poll(() => titled('One account is writing fast').length).toBe(1);
	await settle();
	const urgent = got.filter((g) => g.priority === 5);
	expect(urgent).toHaveLength(1);
	// Each write counts in the background, so the winning check may already see the 11th project.
	const made = /^One account made (\d+) posts in 10 minutes \(alert at 10\)\.$/.exec(
		urgent[0].body
	);
	expect(Number(made?.[1])).toBeGreaterThanOrEqual(10);
	expect(urgent[0].click).toBe('https://postup.now/admin/activity#fast');
	expect(titled('New project')[0]).toMatchObject({ priority: 2, tags: 'hammer_and_wrench' });
	expectNothingPrivate([username, `Fast ${t}`, `Alert project ${t}`, `secret pitch ${t}`]);
	await api.dispose();
});

test('a report sends a high-priority push with the open count only', async () => {
	await holdSurges();
	got.length = 0;
	const t = Date.now();
	const { api, username } = await newUser(`alert-rep-${t}`, `Reporter ${t}`);
	const details = `selling things ${t}`;
	const res = await api.post('/api/reports', {
		data: { targetType: 'user', targetId: 'someone', reason: 'spam', details }
	});
	expect(res.status()).toBe(201);
	await expect.poll(() => titled('New report').length).toBe(1);
	const [r] = titled('New report');
	expect(r).toMatchObject({ priority: 4, click: 'https://postup.now/admin/activity#reports' });
	expect(r.body).toMatch(/^\d+ open reports? to review\.$/);
	expectNothingPrivate([username, details, 'spam', 'someone']);
	await sql`update report set status = 'dismissed' where details = ${details}`;
	await api.dispose();
});

test('the daily summary needs the cron secret and sends one quiet push', async ({ request }) => {
	got.length = 0;
	expect((await request.get('/api/cron/daily-summary')).status()).toBe(401);
	expect(
		(
			await request.get('/api/cron/daily-summary', { headers: { authorization: 'Bearer wrong' } })
		).status()
	).toBe(401);
	expect(got).toHaveLength(0);
	const res = await request.get('/api/cron/daily-summary', {
		headers: { authorization: `Bearer ${CRON_SECRET}` }
	});
	expect(res.status()).toBe(200);
	const out = await res.json();
	expect(out.sent).toBe(true);
	expect(out.counts.signups).toBeGreaterThanOrEqual(8);
	const daily = titled('PostUp daily summary');
	expect(daily).toHaveLength(1);
	expect(daily[0]).toMatchObject({
		priority: 2,
		click: 'https://postup.now/admin/activity#counts'
	});
	expect(daily[0].body).toMatch(
		/^Last 24 hours: \d+ signups?, \d+ postups?, \d+ projects?, \d+ updates?\.\nMedia: \d+ uploads? today, \d+ MB stored, \d+ unused files? cleaned up\.$/
	);
});

test('/admin/activity is 404 for visitors and non-admins, and shows the details to an admin', async ({
	browser
}) => {
	const anon = await pwRequest.newContext({ baseURL: hub.testOrigin });
	expect((await anon.get('/admin/activity')).status()).toBe(404);
	expect((await anon.get('/api/admin/activity')).status()).toBe(404);
	await anon.dispose();

	const t = Date.now();
	const { api } = await newUser(`alert-nonadmin-${t}`, `Not Admin ${t}`);
	expect((await api.get('/admin/activity')).status()).toBe(404);
	expect((await api.get('/api/admin/activity')).status()).toBe(404);
	await api.dispose();

	const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
	const page = await ctx.newPage();
	await page.goto(
		`${hub.testOrigin}/auth/mock?id=admin-fixed&name=adminmock&next=/admin/activity%23fast`
	);
	await expect(page.getByTestId('admin-activity')).toBeVisible();
	const res = await page.request.get('/api/admin/activity');
	expect(res.status()).toBe(200);
	expect(res.headers()['cache-control']).toContain('no-store');
	const data = await res.json();
	// The earlier tests in this file: signups and projects with names, a fast writer, two surges sent.
	expect(
		data.recent.some((e: { kind: string; username: string }) => e.kind === 'signup' && e.username)
	).toBe(true);
	expect(data.fast.length).toBeGreaterThan(0);
	expect(data.surges.find((s: { kind: string }) => s.kind === 'signups').lastSentAt).toBeTruthy();
	expect(data.alertsOn).toBe(true);
	await expect(page.locator('#counts table')).toBeVisible();
	await expect(page.locator('#fast')).toContainText(data.fast[0].username);
	await expect(page.locator('#recent li').first()).toBeVisible();
	// Phone width: nothing wider than the screen.
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - window.innerWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
	await ctx.close();
});
