import type { BatchItem } from 'drizzle-orm/batch';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema';
import { db, dbDriver } from './index';

/** What `build` receives: the database on neon-http, the transaction on postgres-js. */
export type AtomicDb = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Run several writes as one unit: all of them apply, or none do.
 * neon-http (Vercel) has no interactive transactions, so this sends one `db.batch`, which Neon runs
 * in a single transaction. postgres-js (local, tests) runs the same statements in order inside
 * `db.transaction`. `build` only constructs the statements; do not await them or read in between,
 * because a batch cannot branch on an earlier statement's result.
 */
export async function atomic(build: (d: AtomicDb) => BatchItem<'pg'>[]): Promise<void> {
	if (dbDriver === 'neon-http') {
		const items = build(db as unknown as AtomicDb);
		if (!items.length) return;
		await (db as unknown as NeonHttpDatabase<typeof schema>).batch(items as [BatchItem<'pg'>, ...BatchItem<'pg'>[]]);
		return;
	}
	await (db as unknown as PostgresJsDatabase<typeof schema>).transaction(async (tx) => {
		for (const statement of build(tx as unknown as AtomicDb)) await statement;
	});
}
