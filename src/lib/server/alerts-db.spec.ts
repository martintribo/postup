import { describe, expect, it } from 'vitest';
import postgres from 'postgres';

const url = process.env.DATABASE_URL || '';
const onTestDb = url.endsWith('/postup_test');

/** The once-an-hour rule lives in SQL so serverless instances share it. Runs against postup_test only. */
describe('urgent alerts go out at most once an hour per kind', () => {
	it.skipIf(!onTestDb)(
		'the first claim wins, later ones in the hour lose, and an hour later it can send again',
		async () => {
			const { claimHourly } = await import('./alerts');
			const kind = `spec:${process.pid}:${Date.now()}`;
			const sql = postgres(url, { max: 1, onnotice() {} });
			try {
				const results = await Promise.all(Array.from({ length: 5 }, () => claimHourly(kind)));
				expect(results.filter(Boolean)).toHaveLength(1);
				expect(await claimHourly(kind)).toBe(false);
				await sql`update rate_bucket set window_start = now() - interval '61 minutes' where key = ${'alert:' + kind}`;
				expect(await claimHourly(kind)).toBe(true);
				expect(await claimHourly(kind)).toBe(false);
				// Another kind is independent.
				expect(await claimHourly(kind + ':other')).toBe(true);
			} finally {
				await sql`delete from rate_bucket where key like ${'alert:' + kind + '%'}`;
				await sql.end();
			}
		}
	);
});
