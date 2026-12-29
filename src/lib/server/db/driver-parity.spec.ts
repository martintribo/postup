import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sql, getTableName, type SQL } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import { neon, neonConfig } from '@neondatabase/serverless';
import postgres from 'postgres';
import * as schema from './schema';

// rows.ts imports ./index, which needs a URL at import time. postgres() is lazy, so nothing connects.
vi.mock('$env/dynamic/private', () => ({ env: { DATABASE_URL: 'postgres://unused@127.0.0.1:1/unused' } }));
const { rowsOf } = await import('./rows');

/**
 * Staging (handback 007) runs drizzle-orm/neon-http; local and Playwright default to postgres-js.
 * This reads the same local database through both and requires identical results, for every
 * table through the ORM and for the raw SQL shapes the app uses.
 *
 *   PARITY_DATABASE_URL=postgres://postup:postup@127.0.0.1:25018/postup_mig_drift \
 *   NEON_FETCH_ENDPOINT=http://127.0.0.1:24018/sql npx vitest run --project server driver-parity
 *
 * Skipped without those (no proxy). scripts/verify/e2e-neon.sh sets them.
 */
const url = process.env.PARITY_DATABASE_URL || '';
const endpoint = process.env.NEON_FETCH_ENDPOINT || '';
const enabled = /^postgres:\/\/[^@]+@(127\.0\.0\.1|localhost):\d+\/postup_/.test(url) && /^http:\/\/127\.0\.0\.1:\d+\/sql$/.test(endpoint);

describe.skipIf(!enabled)('postgres-js and neon-http return the same data', () => {
	// Built in beforeAll: vitest still runs this body when the suite is skipped.
	let pg: ReturnType<typeof drizzlePg<typeof schema>>;
	let nh: ReturnType<typeof drizzleNeon<typeof schema>>;
	beforeAll(() => {
		neonConfig.fetchEndpoint = () => endpoint;
		pg = drizzlePg(postgres(url, { max: 1, onnotice() {} }), { schema });
		nh = drizzleNeon(neon(url), { schema });
	});

	const tables = (Object.values(schema) as unknown[]).filter((t): t is PgTable => t instanceof PgTable);

	it.each(tables.map((t) => [getTableName(t), t] as const))('ORM select on %s', async (_name, table) => {
		const [a, b] = await Promise.all([
			pg.select().from(table).orderBy(sql`1, 2`).limit(200),
			nh.select().from(table).orderBy(sql`1, 2`).limit(200)
		]);
		expect(b).toEqual(a);
	});

	const raw: [string, SQL][] = [
		['ints, arrays, reals', sql`select count(*)::int as n, (array_agg(name order by id))[1:3] as who, min(latitude) as lat from place`],
		['double precision distance', sql`select id, sqrt(power(latitude - 34, 2) + power(longitude + 118, 2)) * 69 as miles from place order by id limit 5`],
		['timestamptz and bool', sql`select id, created_at, start_time, (ends_at > now()) as live from post order by id limit 5`],
		['jsonb, numeric, bigint', sql`select '{"a":[1,2]}'::jsonb as j, 1.25::numeric as num, count(*) as big from project`],
		['enum and null', sql`select status, join_mode, capacity from post order by id limit 5`],
		['update media jsonb (project-page raw query)', sql`select id, media, article from project_status where media is not null order by id limit 5`],
		['empty result', sql`select 1 as one where false`]
	];

	// paid-db.ts and places/refresh read the Postgres code from the error's cause chain.
	it('errors carry the Postgres code on both drivers', async () => {
		const code = async (run: Promise<unknown>) => {
			try {
				await run;
			} catch (err) {
				const seen = new Set<unknown>();
				let cur: unknown = err;
				while (cur && typeof cur === 'object' && !seen.has(cur)) {
					seen.add(cur);
					const c = (cur as { code?: unknown }).code;
					if (typeof c === 'string' && /^[0-9A-Z]{5}$/.test(c)) return c;
					cur = (cur as { cause?: unknown }).cause;
				}
				return 'no code';
			}
			return 'no error';
		};
		const bad = sql`select 1 / 0 as boom`;
		expect(await code(nh.execute(bad))).toBe(await code(pg.execute(bad)));
		expect(await code(pg.execute(bad))).toBe('22012');
	});

	it.each(raw)('raw execute: %s', async (_name, statement) => {
		const [a, b] = await Promise.all([pg.execute(statement), nh.execute(statement)]);
		expect(Array.isArray(a)).toBe(true);
		expect(Array.isArray(b)).toBe(false);
		expect(rowsOf(b)).toEqual(rowsOf(a));
	});
});

describe('rowsOf', () => {
	it('reads both result shapes and refuses anything else', () => {
		expect(rowsOf([{ a: 1 }])).toEqual([{ a: 1 }]);
		expect(rowsOf({ rows: [{ a: 1 }], rowCount: 1, fields: [] })).toEqual([{ a: 1 }]);
		expect(() => rowsOf({ count: 1 })).toThrow();
	});
});
