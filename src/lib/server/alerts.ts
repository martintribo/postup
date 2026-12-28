import { sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { query } from '$lib/server/db/rows';
import {
	dailyPush,
	ntfyRequest,
	quietPush,
	reportPush,
	surgeDue,
	surgePush,
	thresholds,
	type ActivityKind,
	type DailyCounts,
	type Push,
	type SurgeKind
} from './alerts-rules';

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

/** Error text without URLs, so a topic in a request URL never reaches the logs. */
function quiet(err: unknown): string {
	const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
	return text.replace(/https?:\/\/\S+/gi, '<url>').slice(0, 200);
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

type WaitUntil = (p: Promise<unknown>) => void;

/** Vercel's per-request context (what @vercel/functions' waitUntil reads). Absent locally. */
function platformWaitUntil(): WaitUntil | null {
	try {
		const store = (
			globalThis as Record<
				symbol,
				{ get?: () => { waitUntil?: WaitUntil } | undefined } | undefined
			>
		)[Symbol.for('@vercel/request-context')];
		const ctx = store?.get?.();
		return typeof ctx?.waitUntil === 'function' ? ctx.waitUntil.bind(ctx) : null;
	} catch {
		return null;
	}
}

/** Run alert work after the response: Vercel keeps the function alive for it; elsewhere it is fire and forget. */
function background(work: () => Promise<unknown>): void {
	const run = Promise.resolve()
		.then(work)
		.catch((err) => console.error('alert: failed', quiet(err)));
	platformWaitUntil()?.(run);
}

/**
 * At most one urgent alert per kind per hour, across all serverless instances: the claim is one
 * atomic upsert on rate_bucket (key `alert:<kind>`, window_start = when it last went out).
 * Returns true when this caller won the claim and should send.
 */
export async function claimHourly(kind: string): Promise<boolean> {
	const rows = await query<{ key: string }>(sql`
		INSERT INTO rate_bucket (key, count, window_start)
		VALUES (${'alert:' + kind}, 1, now())
		ON CONFLICT (key) DO UPDATE SET count = rate_bucket.count + 1, window_start = now()
		WHERE rate_bucket.window_start <= now() - interval '1 hour'
		RETURNING key
	`);
	return rows.length > 0;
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
export async function sendDailySummary(): Promise<{ counts: DailyCounts; sent: boolean }> {
	const counts = await dailyCounts();
	const sent = topic() ? await ntfy(dailyPush(counts, origin())) : false;
	return { counts, sent };
}
