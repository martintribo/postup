import { describe, expect, it } from 'vitest';
import postgres from 'postgres';

const url = process.env.DATABASE_URL || '';
const onTestDb = url.endsWith('/postup_test');

/** The counting upserts, on postup_test only. Run with DB_DRIVER=neon-http too (see docs). */
describe.skipIf(!onTestDb)('page view counting', () => {
	it('counts one view per call under the normalised path, and nothing for an excluded path', async () => {
		const { recordView } = await import('./views');
		const sql = postgres(url, { max: 1, onnotice() {} });
		const path = `/u/views-spec-${process.pid}-${Date.now()}`;
		try {
			const before =
				await sql`select coalesce(sum(count), 0)::int as n from page_view_recent where bucket > now() - interval '1 hour'`;
			await Promise.all([recordView(path), recordView(`${path}?a=1`), recordView(`${path}/#x`)]);
			const [row] =
				await sql`select count from page_view where day = (now() at time zone 'UTC')::date and path = ${path}`;
			expect(row.count).toBe(3);
			const after =
				await sql`select coalesce(sum(count), 0)::int as n from page_view_recent where bucket > now() - interval '1 hour'`;
			expect(after[0].n - before[0].n).toBeGreaterThanOrEqual(3);
			expect(await recordView('/api/session')).toBe(false);
			expect(await recordView('/admin/activity')).toBe(false);
		} finally {
			await sql`delete from page_view where path like '/u/views-spec-%'`;
			await sql.end();
		}
	});

	it('past 500 paths a day, a new path counts under "other"', async () => {
		const { recordView } = await import('./views');
		const sql = postgres(url, { max: 1, onnotice() {} });
		const tag = `/u/cap-spec-${process.pid}-${Date.now()}`;
		try {
			const [{ n }] =
				await sql`select count(*)::int as n from page_view where day = (now() at time zone 'UTC')::date`;
			const fill = Math.max(0, 500 - n);
			if (fill) {
				await sql`insert into page_view (day, path, count)
					select (now() at time zone 'UTC')::date, ${tag + '-fill-'} || g, 1 from generate_series(1, ${fill}) g`;
			}
			const [o0] =
				await sql`select coalesce(max(count), 0)::int as c from page_view where day = (now() at time zone 'UTC')::date and path = 'other'`;
			await recordView(`${tag}-new`);
			const [o1] =
				await sql`select coalesce(max(count), 0)::int as c from page_view where day = (now() at time zone 'UTC')::date and path = 'other'`;
			const own = await sql`select 1 from page_view where path = ${tag + '-new'}`;
			expect(own).toHaveLength(0);
			expect(o1.c).toBe(o0.c + 1);
			// A path already stored today still counts under its own name.
			await recordView(`${tag}-fill-1`);
			const [f1] = await sql`select count from page_view where path = ${tag + '-fill-1'}`;
			expect(f1?.count ?? 1).toBeGreaterThanOrEqual(fill ? 2 : 1);
			await sql`update page_view set count = count - 1 where day = (now() at time zone 'UTC')::date and path = 'other'`;
			await sql`delete from page_view where path = 'other' and count <= 0`;
		} finally {
			await sql`delete from page_view where path like ${tag + '%'}`;
			await sql.end();
		}
	});
});
