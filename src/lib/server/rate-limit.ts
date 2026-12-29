import { json, type RequestEvent } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { query } from '$lib/server/db/rows';

export type RateDecision = { ok: true } | { ok: false; retryAfterSec: number };

type Bucket = { limit: number; windowMs: number };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * Per-IP buckets. area-home calls `places.nearby`, `places.refresh`, and `location.geocode`.
 * An unknown bucket fails closed.
 */
const IP_BUCKETS: Record<string, Bucket> = {
	'places.nearby': { limit: 180, windowMs: 10 * MINUTE },
	'places.refresh': { limit: 120, windowMs: 10 * MINUTE },
	'location.geocode': { limit: 120, windowMs: 10 * MINUTE },
	'places.list': { limit: 600, windowMs: 10 * MINUTE },
	'places.create': { limit: 30, windowMs: 10 * MINUTE },
	'places.search': { limit: 120, windowMs: 10 * MINUTE },
	'auth.password': { limit: 20, windowMs: 10 * MINUTE },
	'auth.native': { limit: 20, windowMs: 10 * MINUTE },
	'auth.oauth': { limit: 30, windowMs: 10 * MINUTE },
	'chat.read': { limit: 90, windowMs: MINUTE },
	'chat.send': { limit: 30, windowMs: MINUTE },
	'views.beacon': { limit: 60, windowMs: MINUTE },
	'oauth.register': { limit: 20, windowMs: 10 * MINUTE },
	'oauth.token': { limit: 60, windowMs: 10 * MINUTE }
};

/** Per-account buckets. `llm.call` is capped at 0 until a real budget is set. */
const SUBJECT_BUCKETS: Record<string, Bucket> = {
	'auth.password.user': { limit: 10, windowMs: 10 * MINUTE },
	'auth.agent-token': { limit: 10, windowMs: 60 * MINUTE },
	'upload.image': { limit: 20, windowMs: DAY },
	/** Direct uploads for update media (pictures, videos and their posters). Backfills attach a lot. */
	'upload.media': { limit: 200, windowMs: DAY },
	'push.send': { limit: 30, windowMs: DAY },
	'llm.call': { limit: 0, windowMs: DAY },
	'mcp.call': { limit: 120, windowMs: MINUTE }
};

function closed(sec = 60): RateDecision {
	return { ok: false, retryAfterSec: sec };
}

async function hit(name: string, key: string, bucket: Bucket): Promise<RateDecision> {
	if (bucket.limit < 1) return closed(Math.max(1, Math.ceil(bucket.windowMs / 1000)));
	// ISO text, not a Date: drizzle's sql binder rejects Date (ERR_INVALID_ARG_TYPE).
	const start = new Date(Math.floor(Date.now() / bucket.windowMs) * bucket.windowMs).toISOString();
	try {
		const [row] = await query<{ count: number; window_start: Date | string }>(sql`
			INSERT INTO rate_bucket (key, count, window_start)
			VALUES (${key}, 1, ${start})
			ON CONFLICT (key) DO UPDATE SET
				count = CASE
					WHEN rate_bucket.window_start < ${start} THEN 1
					ELSE LEAST(rate_bucket.count + 1, ${bucket.limit + 1})
				END,
				window_start = CASE
					WHEN rate_bucket.window_start < ${start} THEN ${start}
					ELSE rate_bucket.window_start
				END
			RETURNING count, window_start
		`);
		if (!row) return closed(30);
		const count = Number(row.count);
		const windowStart = new Date(row.window_start).getTime();
		const retryAfterSec = Math.max(1, Math.ceil((windowStart + bucket.windowMs - Date.now()) / 1000));
		if (!Number.isFinite(count) || count > bucket.limit) return closed(retryAfterSec);
		return { ok: true };
	} catch (err) {
		const cause = err && typeof err === 'object' && 'cause' in err ? (err as { cause?: unknown }).cause : err;
		const code = cause && typeof cause === 'object' && 'code' in cause ? String((cause as { code?: unknown }).code) : '';
		const message = String(cause instanceof Error ? cause.message : cause).replace(/postgres:\/\/\S+/gi, 'postgres://redacted');
		console.error('rate limit store failed', name, code, message.slice(0, 400));
		return closed(30);
	}
}

export function clientAddress(event: { getClientAddress?: () => string }): string {
	try {
		const address = event.getClientAddress?.() || 'unknown';
		return address.slice(0, 80) || 'unknown';
	} catch {
		return 'unknown';
	}
}

/** Postgres fixed window for this request's IP. Fails closed when the bucket is unknown or the store errors. */
export async function rateLimit(event: RequestEvent, bucket: string): Promise<RateDecision> {
	const spec = IP_BUCKETS[bucket];
	if (!spec) return closed(60);
	return hit(bucket, `ip:${bucket}:${clientAddress(event)}`, spec);
}

/** Same store, keyed by a user id or other subject instead of the IP. */
export async function rateLimitSubject(bucket: string, subject: string): Promise<RateDecision> {
	const spec = SUBJECT_BUCKETS[bucket];
	if (!spec) return closed(60);
	const who = subject.slice(0, 80) || 'unknown';
	return hit(bucket, `sub:${bucket}:${who}`, spec);
}

/**
 * Future LLM calls must reserve a slot here before contacting any provider.
 * The cap is 0, so this stays fail-closed until the budget is a reviewed code change.
 */
export async function reserveLlmCall(): Promise<RateDecision> {
	return rateLimitSubject('llm.call', 'all');
}

export function tooMany(retryAfterSec: number, error = 'Too many requests') {
	return json({ error }, { status: 429, headers: { 'retry-after': String(retryAfterSec) } });
}
