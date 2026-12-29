import { sql } from 'drizzle-orm';
import { query } from '$lib/server/db/rows';
import type { UploadLimits } from './upload-budget-rules';

/**
 * Reserve one upload against the daily budgets (UTC day, rate_bucket rows):
 *   `upload.user:<id>`  per user, then
 *   `upload.day.count`  uploads site-wide, and `upload.day.mb` declared megabytes site-wide.
 * Over the user's limit: 429. Over a site-wide limit: 503 "paused", and the caller alerts.
 * `scope` prefixes the keys (tests). Fails closed if the store errors.
 */
export type Reserve =
	| { ok: true }
	| { ok: false; status: 429 | 503; error: string; paused?: boolean };

async function bump(key: string, by: number): Promise<number> {
	const day = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z').toISOString();
	const [row] = await query<{ count: number | string }>(sql`
		INSERT INTO rate_bucket (key, count, window_start) VALUES (${key}, ${by}, ${day})
		ON CONFLICT (key) DO UPDATE SET
			count = CASE WHEN rate_bucket.window_start < ${day} THEN ${by} ELSE rate_bucket.count + ${by} END,
			window_start = ${day}
		RETURNING count`);
	return Number(row?.count ?? Infinity);
}

export async function reserveUpload(
	userId: string,
	size: number,
	limits: UploadLimits,
	scope = ''
): Promise<Reserve> {
	try {
		const mine = await bump(`${scope}upload.user:${userId.slice(0, 80)}`, 1);
		if (mine > limits.perUser)
			return {
				ok: false,
				status: 429,
				error: `You can upload ${limits.perUser} files a day; try again tomorrow`
			};
		const mb = Math.max(1, Math.ceil(size / (1024 * 1024)));
		const [n, total] = [
			await bump(`${scope}upload.day.count`, 1),
			await bump(`${scope}upload.day.mb`, mb)
		];
		if (n > limits.dailyMax || total > limits.dailyMb)
			return {
				ok: false,
				status: 503,
				error: 'Uploads are paused for today. Try again tomorrow.',
				paused: true
			};
		return { ok: true };
	} catch (err) {
		console.error(
			'upload budget store failed',
			String((err as Error)?.message ?? err)
				.replace(/postgres:\/\/\S+/gi, 'postgres://redacted')
				.slice(0, 300)
		);
		return { ok: false, status: 503, error: 'Uploads are unavailable right now' };
	}
}

/** Today's site-wide counts, for the daily summary. */
export async function uploadsToday(): Promise<number> {
	const [row] = await query<{ n: number | string }>(sql`
		select count(*)::int as n from media_upload where created_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'`);
	return Number(row?.n ?? 0);
}
