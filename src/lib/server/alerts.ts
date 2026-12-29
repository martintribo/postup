import { sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { query } from '$lib/server/db/rows';
import { background as run, quietError as quiet } from './background';
import {
	dailyPush,
	draftsPush,
	ntfyRequest,
	quietPush,
	reportPush,
	surgeDue,
	surgePush,
	thresholds,
	uploadsPausedPush,
	type ActivityKind,
	type DailyCounts,
	type MediaCounts,
	type Push,
	type SurgeKind
} from './alerts-rules';
import { viewsSpikePush as spikePush } from './alerts-rules';

/** Views spike push for ./views.ts (ALERT_VIEWS_PER_HOUR). Counts only. */
export function viewsSpikePush(count: number, limit: number): Push {
	return spikePush(count, limit, origin());
}

/**
 * Operator alerts over ntfy (docs/activity-alerts.md). Martin's phone, not users' phones: user
 * notifications are ./notify.ts and ./push.ts.
 *
 * Without NTFY_TOPIC nothing happens at all, no fetch and no query, so dev, tests and preview
 * deployments stay silent. Nothing here throws or holds up the request that triggered it.
 */

const TIMEOUT_MS = 1500;

function topic(): string {
	return (env.NTFY_TOPIC ?? '').trim();
}

function origin(): string {
	return env.ALERT_ORIGIN || 'https://postup.now';
}

/** POST one push. Resolves to whether ntfy accepted it; never rejects. */
export async function ntfy(p: Push): Promise<boolean> {
	const t = topic();
	if (!t) return false;
	const { url, init } = ntfyRequest(
		env.NTFY_URL || 'https://ntfy.sh',
		t,
		p,
		env.NTFY_TOKEN || undefined
	);
	try {
		const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
		if (!res.ok) console.error('alert: ntfy answered', res.status);
		return res.ok;
	} catch (err) {
		console.error('alert: ntfy failed', quiet(err));
		return false;
	}
}

/**
 * At most one urgent alert per kind per hour, across all serverless instances: the claim is one
 * atomic upsert on rate_bucket (key `alert:<kind>`, window_start = when it last went out).
 * Returns true when this caller won the claim and should send.
 */
export async function claimHourly(kind: string, every: '1 hour' | '24 hours' = '1 hour'): Promise<boolean> {
	const rows = await query<{ key: string }>(sql`
		INSERT INTO rate_bucket (key, count, window_start)
		VALUES (${'alert:' + kind}, 1, now())
		ON CONFLICT (key) DO UPDATE SET count = rate_bucket.count + 1, window_start = now()
		WHERE rate_bucket.window_start <= now() - ${every}::interval
		RETURNING key
	`);
	return rows.length > 0;
}

/** Site-wide upload budget used up: one urgent push a day, counts only. */
export function alertUploadsPaused(): void {
	background(async () => {
		if (!(await claimHourly('uploads-paused', '24 hours'))) return;
		await ntfy(uploadsPausedPush(origin()));
	});
}

function background(work: () => Promise<unknown>): void {
	run('alert', work);
}

async function count(statement: ReturnType<typeof sql>): Promise<number> {
	const [row] = await query<{ n: number | string }>(statement);
	return Number(row?.n ?? 0);
}

/** Postups, projects and project updates, the things a person posts. */
function postsSince(interval: string) {
	return sql`
		select (
			(select count(*) from post where created_at > now() - ${interval}::interval)
			+ (select count(*) from project where created_at > now() - ${interval}::interval)
			+ (select count(*) from project_status where created_at > now() - ${interval}::interval)
		)::int as n`;
}

function userWritesSince(userId: string, interval: string) {
	return sql`
		select (
			(select count(*) from post where user_id = ${userId} and created_at > now() - ${interval}::interval)
			+ (select count(*) from project where user_id = ${userId} and created_at > now() - ${interval}::interval)
			+ (select count(*) from project_status s join project p on p.id = s.project_id
				where p.user_id = ${userId} and s.created_at > now() - ${interval}::interval)
		)::int as n`;
}

const KIND_SINCE: Record<ActivityKind, (interval: string) => ReturnType<typeof sql>> = {
	signup: (i) =>
		sql`select count(*)::int as n from "user" where created_at > now() - ${i}::interval`,
	postup: (i) => sql`select count(*)::int as n from post where created_at > now() - ${i}::interval`,
	project: (i) =>
		sql`select count(*)::int as n from project where created_at > now() - ${i}::interval`,
	update: (i) =>
		sql`select count(*)::int as n from project_status where created_at > now() - ${i}::interval`
};

async function surge(kind: SurgeKind, n: number): Promise<void> {
	const t = thresholds(env);
	if (!surgeDue(kind, n, t)) return;
	if (!(await claimHourly(`surge:${kind}`))) return;
	await ntfy(surgePush(kind, n, t, origin()));
}

/**
 * Call right after a signup, postup, project or project update is written. Sends the quiet push
 * (kind and a count only), then checks the surge counts. Returns at once; the work runs in the
 * background. `userId` is only used to count that account's writes; it never leaves the server.
 */
export function alertActivity(kind: ActivityKind, a: { userId: string }): void {
	if (!topic()) return;
	background(async () => {
		await ntfy(quietPush(kind, await count(KIND_SINCE[kind]('24 hours')), origin()));
		if (kind === 'signup') {
			await surge('signups', await count(KIND_SINCE.signup('1 hour')));
			return;
		}
		await surge('posts', await count(postsSince('1 hour')));
		await surge('user-writes', await count(userWritesSince(a.userId, '10 minutes')));
	});
}

/** A user filed a report: a high-priority push straight away, with the number of open reports. */
export function alertReport(): void {
	if (!topic()) return;
	background(async () => {
		await ntfy(
			reportPush(
				await count(sql`select count(*)::int as n from report where status = 'open'`),
				origin()
			)
		);
	});
}

/** An agent staged a draft: at most once an hour, a quiet push with how many drafts wait site-wide. */
export function alertDraftsWaiting(): void {
	if (!topic()) return;
	background(async () => {
		const n = await count(sql`select count(*)::int as n from project_change where status = 'pending'`);
		if (n < 1 || !(await claimHourly('drafts'))) return;
		await ntfy(draftsPush(n, origin()));
	});
}

export async function dailyCounts(): Promise<DailyCounts> {
	const [row] = await query<Record<keyof DailyCounts, number | string>>(sql`
		select
			(select count(*) from "user" where created_at > now() - interval '24 hours')::int as signups,
			(select count(*) from post where created_at > now() - interval '24 hours')::int as postups,
			(select count(*) from project where created_at > now() - interval '24 hours')::int as projects,
			(select count(*) from project_status where created_at > now() - interval '24 hours')::int as updates
	`);
	return {
		signups: Number(row?.signups ?? 0),
		postups: Number(row?.postups ?? 0),
		projects: Number(row?.projects ?? 0),
		updates: Number(row?.updates ?? 0)
	};
}

/** The cron route's work: count the last 24 hours and send the summary (awaited, it is the whole request). */
export async function sendDailySummary(): Promise<{ counts: DailyCounts; media: MediaCounts; sent: boolean }> {
	const { pruneRecentViews } = await import('./views');
	await pruneRecentViews().catch((err) => console.error('views: prune failed', quiet(err)));
	const { cleanupMedia, mediaBytesStored } = await import('./media-cleanup');
	const { uploadsToday } = await import('./upload-budget');
	const cleaned = await cleanupMedia().catch((err) => {
		console.error('media: cleanup failed', quiet(err));
		return { deleted: 0, bytes: 0 };
	});
	const counts = await dailyCounts();
	const media = {
		uploads: await uploadsToday().catch(() => 0),
		mbStored: Math.round((await mediaBytesStored().catch(() => 0)) / (1024 * 1024)),
		cleaned: cleaned.deleted
	};
	const sent = topic() ? await ntfy(dailyPush(counts, origin(), media)) : false;
	return { counts, media, sent };
}
