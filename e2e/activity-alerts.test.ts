import { createServer, type Server } from 'node:http';
import { expect, request as pwRequest, test, type APIRequestContext } from '@playwright/test';
import postgres from 'postgres';
import { alertEnv, readHub } from '../scripts/verify/hub-env.mjs';

/**
 * Operator alerts (docs/activity-alerts.md) against a fake ntfy. The test server always runs with
 * NTFY_URL pointing here and NTFY_TOPIC=postup-e2e (scripts/verify/hub-env.mjs); this file is the
 * only one that listens. With NTFY_TOPIC unset nothing is sent: src/lib/server/alerts.spec.ts.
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

const quietFor = (username: string, title: string) =>
	got.filter((g) => g.title === title && g.body.startsWith(`@${username}`));
const settle = () => new Promise((r) => setTimeout(r, 1500));

test('a signup sends one quiet push with the username and a link, and nothing private', async () => {
	await holdSurges();
	got.length = 0;
	const t = Date.now();
	const { api, username } = await newUser(`alert-one-${t}`, `Alert One ${t}`);
	await expect.poll(() => quietFor(username, 'New signup').length).toBe(1);
	await settle();
	expect(quietFor(username, 'New signup')).toHaveLength(1);
	const [p] = quietFor(username, 'New signup');
	expect(p).toMatchObject({
		topic: NTFY_TOPIC,
		priority: 2,
		tags: 'wave',
		body: `@${username} signed up`,
		auth: ''
	});
	expect(p.click).toBe(`https://postup.now/u/${username}`);
	expect(p.body).not.toContain('@example');
	expect(got.filter((g) => g.priority === 5)).toHaveLength(0);
	await api.dispose();
});

test('a burst of signups sends one urgent push, not one per signup', async () => {
	await holdSurges('signups');
	got.length = 0;
	const t = Date.now();
	const users = [];
	for (let i = 0; i < 6; i++) users.push(await newUser(`alert-burst-${t}-${i}`, `Burst ${i} ${t}`));
	await expect
		.poll(() => users.filter((u) => quietFor(u.username, 'New signup').length === 1).length)
		.toBe(6);
	await expect.poll(() => got.filter((g) => g.title === 'Signup surge').length).toBe(1);
	await settle();
	const urgent = got.filter((g) => g.priority === 5);
	expect(urgent).toHaveLength(1);
	expect(urgent[0]).toMatchObject({
		title: 'Signup surge',
		tags: 'rotating_light',
		topic: NTFY_TOPIC
	});
	expect(urgent[0].body).toMatch(/^\d+ signups in the last hour \(alert above 5\)\.$/);
	for (const u of users) await u.api.dispose();
});

test('one account writing fast sends one urgent push naming it', async () => {
	await holdSurges('user-writes');
	got.length = 0;
	const t = Date.now();
	const { api, username } = await newUser(`alert-fast-${t}`, `Fast ${t}`);
	for (let i = 0; i < 11; i++) {
		const res = await api.post('/api/projects', {
			data: { name: `Alert project ${t} ${i}`, shortDescription: `number ${i}` }
		});
		expect(res.status()).toBe(201);
	}
	await expect.poll(() => quietFor(username, 'New project').length).toBe(11);
	await expect
		.poll(() => got.filter((g) => g.title === 'One account is writing fast').length)
		.toBe(1);
	await settle();
	const urgent = got.filter((g) => g.priority === 5);
	expect(urgent).toHaveLength(1);
	expect(urgent[0].body).toContain(`@${username} made 10`);
	expect(urgent[0].click).toBe(`https://postup.now/u/${username}`);
	const [project] = quietFor(username, 'New project');
	expect(project.body).toBe(`@${username}: Alert project ${t} 0: number 0`);
	expect(project.priority).toBe(2);
	await sql`update project set hidden = true where name like ${`Alert project ${t} %`}`;
	await api.dispose();
});

test('a report sends a high-priority push linking to the admin queue', async () => {
	await holdSurges();
	got.length = 0;
	const t = Date.now();
	const { api, username } = await newUser(`alert-rep-${t}`, `Reporter ${t}`);
	const res = await api.post('/api/reports', {
		data: { targetType: 'user', targetId: 'someone', reason: 'spam', details: 'selling things' }
	});
	expect(res.status()).toBe(201);
	await expect.poll(() => got.filter((g) => g.title === 'New report').length).toBe(1);
	const [r] = got.filter((g) => g.title === 'New report');
	expect(r).toMatchObject({
		priority: 4,
		body: `@${username} reported a user as spam: selling things`,
		click: 'https://postup.now/admin/reports'
	});
	await sql`update report set status = 'dismissed' where details = 'selling things' and status = 'open'`;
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
	const daily = got.filter((g) => g.title === 'PostUp daily summary');
	expect(daily).toHaveLength(1);
	expect(daily[0].priority).toBe(2);
	expect(daily[0].body).toMatch(
		/^Last 24 hours: \d+ signups, \d+ postups?, \d+ projects?, \d+ updates?\.$/
	);
});
