import { describe, expect, it } from 'vitest';
import postgres from 'postgres';

const url = process.env.DATABASE_URL || '';
const onTestDb = url.endsWith('/postup_test');

/** The upload budgets and the media cleanup, on postup_test only (both drivers: DB_DRIVER=neon-http). */
describe.skipIf(!onTestDb)('upload budget and cleanup', () => {
	it('stops a user at their daily limit and everyone at the site-wide limit', async () => {
		const { reserveUpload } = await import('./upload-budget');
		const sql = postgres(url, { max: 1, onnotice() {} });
		const tag = `budget-${process.pid}-${Date.now()}`;
		try {
			const limits = { perUser: 2, dailyMax: 3, dailyMb: 1000 };
			const scope = `${tag}:`;
			expect(await reserveUpload(`${tag}-a`, 1000, limits, scope)).toEqual({ ok: true });
			expect(await reserveUpload(`${tag}-a`, 1000, limits, scope)).toEqual({ ok: true });
			expect(await reserveUpload(`${tag}-a`, 1000, limits, scope)).toMatchObject({
				ok: false,
				status: 429
			});
			expect(await reserveUpload(`${tag}-b`, 1000, limits, scope)).toEqual({ ok: true });
			const paused = await reserveUpload(`${tag}-c`, 1000, limits, scope);
			expect(paused).toMatchObject({ ok: false, status: 503 });
			// Declared bytes count too.
			const mb = { perUser: 10, dailyMax: 100, dailyMb: 3 };
			expect(await reserveUpload(`${tag}-d`, 2 * 1024 * 1024, mb, `${tag}mb:`)).toEqual({
				ok: true
			});
			expect(await reserveUpload(`${tag}-d`, 2 * 1024 * 1024, mb, `${tag}mb:`)).toMatchObject({
				ok: false,
				status: 503
			});
		} finally {
			await sql`delete from rate_bucket where key like ${'%' + tag + '%'}`;
			await sql.end();
		}
	});

	it('cleanup deletes unattached, refused and rejected-only media, and keeps anything in use', async () => {
		const { cleanupMedia } = await import('./media-cleanup');
		const { existsSync, mkdirSync, writeFileSync } = await import('node:fs');
		const sql = postgres(url, { max: 1, onnotice() {} });
		const t = `${process.pid}x${Date.now()}`;
		const key = (n: string) => `media/clean${t}${n}aaaaaaaa.png`;
		const keys = {
			fresh: key('fresh'),
			stale: key('stale'),
			refused: key('refused'),
			rejected: key('rejected'),
			live: key('live'),
			pending: key('pend'),
			young: key('young'),
			cover: key('cover')
		};
		mkdirSync('static/uploads/media', { recursive: true });
		for (const k of Object.values(keys)) writeFileSync(`static/uploads/${k}`, 'x');
		const [u] = await sql<{ id: string }[]>`select id from "user" order by created_at limit 1`;
		const row = (k: string, status: string, age: string) =>
			sql`insert into media_upload (id, user_id, key, kind, content_type, size, status, created_at) values (${'mu-' + k}, ${u.id}, ${k}, 'image', 'image/png', 1, ${status}, now() - ${age}::interval)`;
		try {
			await row(keys.fresh, 'pending', '1 hour');
			await row(keys.stale, 'pending', '25 hours');
			await row(keys.refused, 'rejected', '1 hour');
			await row(keys.rejected, 'ready', '8 days');
			await row(keys.live, 'ready', '8 days');
			await row(keys.pending, 'ready', '8 days');
			await row(keys.young, 'ready', '2 days');
			await row(keys.cover, 'ready', '8 days');
			// Used only as a project's cover: kept.
			await sql`insert into project (name, short_description, description, user_id, cover_media, hidden, created_at, updated_at)
				values (${'Cover ' + t}, 'x', 'x', ${u.id}, ${sql.json({ url: `/uploads/${keys.cover}`, alt: null })}, true, now(), now())`;
			const [p] = await sql<{ id: number }[]>`select id from project order by id limit 1`;
			const media = (k: string) => JSON.stringify([{ url: `/uploads/${k}`, kind: 'image' }]);
			await sql`insert into project_change (user_id, agent_session_id, action, target_project_id, payload, status, created_at)
				values (${u.id}, ${'s-' + t}, 'status_update', ${p.id}, ${sql.json({ body: 'x', media: JSON.parse(media(keys.rejected)) })}, 'rejected', now() - interval '8 days'),
				       (${u.id}, ${'s-' + t}, 'status_update', ${p.id}, ${sql.json({ body: 'x', media: JSON.parse(media(keys.pending)) })}, 'pending', now() - interval '8 days'),
				       (${u.id}, ${'s-' + t}, 'status_update', ${p.id}, ${sql.json({ body: 'x', media: JSON.parse(media(keys.young)) })}, 'withdrawn', now() - interval '2 days')`;
			await sql`insert into project_status (project_id, body, media, occurred_at, created_at) values (${p.id}, ${'clean ' + t}, ${sql.json(JSON.parse(media(keys.live)))}, now(), now())`;

			const out = await cleanupMedia();
			expect(out.deleted).toBeGreaterThanOrEqual(3);
			const left = (
				await sql<
					{ key: string }[]
				>`select key from media_upload where key like ${'media/clean' + t + '%'}`
			)
				.map((r) => r.key)
				.sort();
			expect(left).toEqual([keys.cover, keys.fresh, keys.live, keys.pending, keys.young].sort());
			expect(existsSync(`static/uploads/${keys.cover}`)).toBe(true);
			expect(existsSync(`static/uploads/${keys.stale}`)).toBe(false);
			expect(existsSync(`static/uploads/${keys.refused}`)).toBe(false);
			expect(existsSync(`static/uploads/${keys.rejected}`)).toBe(false);
			expect(existsSync(`static/uploads/${keys.live}`)).toBe(true);
		} finally {
			await sql`delete from project_status where body = ${'clean ' + t}`;
			await sql`delete from project where name = ${'Cover ' + t}`;
			await sql`delete from project_change where agent_session_id = ${'s-' + t}`;
			await sql`delete from media_upload where key like ${'media/clean' + t + '%'}`;
			await sql.end();
		}
	});
});
