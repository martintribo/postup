import { sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { query } from '$lib/server/db/rows';
import { background } from './background';
import {
	OTHER_PATH,
	VIEW_PATHS_PER_DAY,
	isBot,
	isDocumentRequest,
	viewPath,
	viewsAlertLimit
} from './views-rules';

/**
 * Privacy-first page view counts (docs/activity-alerts.md). Two atomic upserts per view: one
 * on page_view (UTC day, path) and one on page_view_recent (10-minute bucket, all pages).
 * Nothing about the visitor is stored. Counting runs after the response and never throws.
 */

/** Count one view of `rawPath` now. Awaitable for tests; callers go through countView. */
export async function recordView(rawPath: string): Promise<boolean> {
	const path = viewPath(rawPath);
	if (!path) return false;
	await query(sql`
		INSERT INTO page_view (day, path, count)
		SELECT d.day,
			CASE
				WHEN EXISTS (SELECT 1 FROM page_view WHERE day = d.day AND path = ${path}) THEN ${path}
				WHEN (SELECT count(*) FROM page_view WHERE day = d.day) < ${VIEW_PATHS_PER_DAY} THEN ${path}
				ELSE ${OTHER_PATH}
			END,
			1
		FROM (SELECT (now() AT TIME ZONE 'UTC')::date AS day) d
		ON CONFLICT (day, path) DO UPDATE SET count = page_view.count + 1
	`);
	await query(sql`
		INSERT INTO page_view_recent (bucket, count)
		VALUES (to_timestamp(floor(extract(epoch FROM now()) / 600) * 600), 1)
		ON CONFLICT (bucket) DO UPDATE SET count = page_view_recent.count + 1
	`);
	await spikeCheck();
	return true;
}

async function spikeCheck(): Promise<void> {
	const limit = viewsAlertLimit(env.ALERT_VIEWS_PER_HOUR);
	if (!limit || !(env.NTFY_TOPIC ?? '').trim()) return;
	const [row] = await query<{ n: number | string }>(
		sql`SELECT coalesce(sum(count), 0)::int AS n FROM page_view_recent WHERE bucket > now() - interval '1 hour'`
	);
	const n = Number(row?.n ?? 0);
	if (n <= limit) return;
	const { claimHourly, ntfy, viewsSpikePush } = await import('./alerts');
	if (await claimHourly('surge:views')) await ntfy(viewsSpikePush(n, limit));
}

/** Fire and forget: count a view after the response. Bots and excluded paths are dropped first, with no query. */
export function countView(rawPath: string, userAgent: string | null): void {
	if (isBot(userAgent) || !viewPath(rawPath)) return;
	background('views', () => recordView(rawPath));
}

/** From hooks.server.ts, after a page is rendered: counts real document loads only. */
export function countDocument(
	event: { request: Request; url: URL; isDataRequest: boolean },
	response: Response
): void {
	if (response.status !== 200) return;
	if (!(response.headers.get('content-type') ?? '').includes('text/html')) return;
	const h = event.request.headers;
	const doc = isDocumentRequest({
		method: event.request.method,
		accept: h.get('accept'),
		secFetchDest: h.get('sec-fetch-dest'),
		purpose: h.get('sec-purpose') ?? h.get('purpose'),
		isDataRequest: event.isDataRequest
	});
	if (doc) countView(event.url.pathname, h.get('user-agent'));
}

/** Old 10-minute buckets go after 8 days (the 7-day total needs 7). Called from the daily cron. */
export async function pruneRecentViews(): Promise<void> {
	await query(sql`DELETE FROM page_view_recent WHERE bucket < now() - interval '8 days'`);
}
