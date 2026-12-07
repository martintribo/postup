import type { SQL } from 'drizzle-orm';
import { db } from './index';

/**
 * Rows from a raw `db.execute` result. postgres-js returns the row array itself; neon-http
 * (what Vercel runs) returns `{ rows, fields, rowCount, ... }`. Spreading or destructuring the
 * neon-http object throws "rows is not iterable", which took staging down in handback 007.
 */
export function rowsOf<T>(result: unknown): T[] {
	if (Array.isArray(result)) return result as T[];
	if (result && typeof result === 'object' && Array.isArray((result as { rows?: unknown }).rows)) {
		return (result as { rows: T[] }).rows;
	}
	throw new Error('db.execute returned neither an array nor { rows }');
}

/** Run raw SQL and get its rows on either driver. Use this instead of `db.execute` directly. */
export async function query<T>(statement: SQL): Promise<T[]> {
	return rowsOf<T>(await db.execute(statement));
}
