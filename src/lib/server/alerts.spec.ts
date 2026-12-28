import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env: Record<string, string | undefined> = {};
vi.mock('$env/dynamic/private', () => ({ env }));
// alerts.ts reads the database through rows.ts; the topic tests never get that far.
const queries: unknown[] = [];
vi.mock('$lib/server/db/rows', () => ({
	query: vi.fn(async (s: unknown) => {
		queries.push(s);
		return [{ username: 'sam', n: 0, key: 'k' }];
	})
}));

const { alertActivity, alertReport, ntfy, sendDailySummary } = await import('./alerts');

const push = { title: 'T', body: 'B', priority: 2, tags: [] };

describe('alerts without NTFY_TOPIC', () => {
	beforeEach(() => {
		for (const k of Object.keys(env)) delete env[k];
		queries.length = 0;
	});
	afterEach(() => vi.unstubAllGlobals());

	it('send nothing and query nothing', async () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		alertActivity('signup', { userId: 'u1', username: 'sam', path: '/u/sam' });
		alertActivity('postup', { userId: 'u1', text: 'hi', path: '/postups/1' });
		alertReport({ reporterId: 'u1', targetType: 'post', reason: 'spam' });
		expect(await ntfy(push)).toBe(false);
		await new Promise((r) => setTimeout(r, 20));
		expect(fetch).not.toHaveBeenCalled();
		expect(queries).toHaveLength(0);
	});

	it('the daily summary still counts but does not send', async () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		const out = await sendDailySummary();
		expect(out.sent).toBe(false);
		expect(fetch).not.toHaveBeenCalled();
	});
});

describe('alerts with NTFY_TOPIC', () => {
	beforeEach(() => {
		for (const k of Object.keys(env)) delete env[k];
		env.NTFY_TOPIC = 'secret-topic';
		env.NTFY_URL = 'http://127.0.0.1:9';
		queries.length = 0;
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('never throws when ntfy is down, and does not log the topic', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string) => Promise.reject(new TypeError(`fetch failed for ${url}`)))
		);
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		expect(await ntfy(push)).toBe(false);
		expect(JSON.stringify(log.mock.calls)).not.toContain('secret-topic');
	});

	it('gives up after 1.5 seconds', async () => {
		let signal: AbortSignal | undefined;
		vi.stubGlobal(
			'fetch',
			vi.fn((_url: string, init: RequestInit) => {
				signal = init.signal ?? undefined;
				return new Promise((_res, rej) =>
					signal?.addEventListener('abort', () => rej(signal?.reason))
				);
			})
		);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const started = Date.now();
		expect(await ntfy(push)).toBe(false);
		const took = Date.now() - started;
		expect(signal?.aborted).toBe(true);
		expect(took).toBeGreaterThanOrEqual(1400);
		expect(took).toBeLessThan(3000);
	});

	it('returns before the push goes out', async () => {
		let release!: () => void;
		const fetch = vi.fn(
			() => new Promise<Response>((res) => (release = () => res(new Response('ok'))))
		);
		vi.stubGlobal('fetch', fetch);
		const returned = alertActivity('signup', { userId: 'u1', username: 'sam', path: '/u/sam' });
		expect(returned).toBeUndefined();
		await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
		release();
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(url.startsWith('http://127.0.0.1:9/secret-topic?')).toBe(true);
		expect(init.body).toBe('@sam signed up');
	});

	it('hands the work to Vercel waitUntil when the request context has one', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response('ok'))
		);
		const waitUntil = vi.fn();
		const key = Symbol.for('@vercel/request-context');
		(globalThis as Record<symbol, unknown>)[key] = { get: () => ({ waitUntil }) };
		try {
			alertActivity('signup', { userId: 'u1', username: 'sam', path: '/u/sam' });
			expect(waitUntil).toHaveBeenCalledTimes(1);
			await waitUntil.mock.calls[0][0];
		} finally {
			delete (globalThis as Record<symbol, unknown>)[key];
		}
	});
});
