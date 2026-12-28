import { sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import type { AdminActivity, AdminActivityCounts, AdminActivityKind } from '$lib/contracts';
import { query } from '$lib/server/db/rows';
import { SURGE_KINDS, thresholds, type SurgeKind } from './alerts-rules';
import { viewsAlertLimit } from './views-rules';

/**
 * Data for /admin/activity, the page every operator alert links to. This is where usernames and
 * what people posted are shown, so only an admin request may call it (api/admin/activity).
 */

const iso = (v: unknown): string => new Date(v as string | Date).toISOString();
const num = (v: unknown): number => Number(v ?? 0);

async function counts(interval: string): Promise<AdminActivityCounts> {
	const [r] = await query<Record<keyof AdminActivityCounts, number | string>>(sql`
		select
			(select count(*) from "user" where created_at > now() - ${interval}::interval)::int as signups,
			(select count(*) from post where created_at > now() - ${interval}::interval)::int as postups,
			(select count(*) from project where created_at > now() - ${interval}::interval)::int as projects,
			(select count(*) from project_status where created_at > now() - ${interval}::interval)::int as updates,
			(select count(*) from report where created_at > now() - ${interval}::interval)::int as reports
	`);
	return {
		signups: num(r?.signups),
		postups: num(r?.postups),
		projects: num(r?.projects),
		updates: num(r?.updates),
		reports: num(r?.reports)
	};
}

type RecentRow = {
	kind: AdminActivityKind;
	at: string | Date;
	username: string | null;
	text: string | null;
	ref: string | null;
};

function href(r: RecentRow): string | null {
	if (!r.ref) return null;
	if (r.kind === 'signup') return `/u/${encodeURIComponent(r.ref)}`;
	if (r.kind === 'postup') return `/postups/${r.ref}`;
	if (r.kind === 'report') return '/admin/reports';
	return `/projects/${r.ref}`;
}

async function recent(): Promise<AdminActivity['recent']> {
	const rows = await query<RecentRow>(sql`
		select * from (
			select 'signup' as kind, u.created_at as at, u.username, null::text as text, u.username as ref
				from "user" u where u.created_at > now() - interval '7 days' and u.deleted_at is null
			union all
			select 'postup', p.created_at, u.username, p.activity, p.id::text
				from post p left join "user" u on u.id = p.user_id where p.created_at > now() - interval '7 days'
			union all
			select 'project', p.created_at, u.username, p.name, p.id::text
				from project p left join "user" u on u.id = p.user_id where p.created_at > now() - interval '7 days'
			union all
			select 'update', s.created_at, u.username, coalesce(nullif(s.title, ''), nullif(s.pitch, ''), left(s.body, 120)), p.id::text
				from project_status s join project p on p.id = s.project_id left join "user" u on u.id = p.user_id
				where s.created_at > now() - interval '7 days'
			union all
			select 'report', r.created_at, u.username, r.reason || ' · ' || r.target_type, r.id::text
				from report r left join "user" u on u.id = r.reporter_id where r.created_at > now() - interval '7 days'
		) e
		order by at desc
		limit 50
	`);
	return rows.map((r) => ({
		kind: r.kind,
		at: iso(r.at),
		username: r.username,
		text: (r.text ?? '').slice(0, 160),
		href: href(r)
	}));
}

/** Peak writes by one account within any 10-minute window, for accounts that reached the alert level. */
async function fast(limit: number): Promise<AdminActivity['fast']> {
	const rows = await query<{ username: string; most: number | string; last_at: string | Date }>(sql`
		with w as (
			select user_id, created_at from post where user_id is not null and created_at > now() - interval '7 days'
			union all
			select user_id, created_at from project where user_id is not null and created_at > now() - interval '7 days'
			union all
			select p.user_id, s.created_at from project_status s join project p on p.id = s.project_id
				where p.user_id is not null and s.created_at > now() - interval '7 days'
		), c as (
			select user_id, created_at,
				count(*) over (partition by user_id order by created_at range between interval '10 minutes' preceding and current row) as n
			from w
		)
		select u.username, max(c.n)::int as most, max(c.created_at) filter (where c.n >= ${limit}) as last_at
		from c join "user" u on u.id = c.user_id
		group by u.username
		having max(c.n) >= ${limit}
		order by last_at desc
		limit 20
	`);
	return rows.map((r) => ({ username: r.username, most: num(r.most), lastAt: iso(r.last_at) }));
}

async function surges(): Promise<AdminActivity['surges']> {
	const rows = await query<{ key: string; window_start: string | Date }>(
		sql`select key, window_start from rate_bucket where key like 'alert:surge:%'`
	);
	const at = new Map(rows.map((r) => [r.key.slice('alert:surge:'.length), iso(r.window_start)]));
	const kinds: (SurgeKind | 'views')[] = [...SURGE_KINDS, 'views'];
	return kinds.map((kind) => ({ kind, lastSentAt: at.get(kind) ?? null }));
}

async function views(): Promise<AdminActivity['views']> {
	const [totals, top, daily] = await Promise.all([
		query<{ hour: number | string; day: number | string; week: number | string }>(sql`
			select
				coalesce(sum(count) filter (where bucket > now() - interval '1 hour'), 0)::int as hour,
				coalesce(sum(count) filter (where bucket > now() - interval '24 hours'), 0)::int as day,
				coalesce(sum(count) filter (where bucket > now() - interval '7 days'), 0)::int as week
			from page_view_recent`),
		query<{ path: string; count: number | string }>(sql`
			select path, sum(count)::int as count from page_view
			where day > (now() at time zone 'UTC')::date - 7
			group by path order by 2 desc, 1 limit 10`),
		query<{ day: string; count: number | string }>(sql`
			select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(v.count), 0)::int as count
			from generate_series((now() at time zone 'UTC')::date - 13, (now() at time zone 'UTC')::date, interval '1 day') as d(day)
			left join page_view v on v.day = d.day::date
			group by d.day order by d.day`)
	]);
	const t = totals[0];
	return {
		hour: num(t?.hour),
		day: num(t?.day),
		week: num(t?.week),
		top: top.map((r) => ({ path: r.path, count: num(r.count) })),
		daily: daily.map((r) => ({ day: String(r.day), count: num(r.count) })),
		alertPerHour: viewsAlertLimit(env.ALERT_VIEWS_PER_HOUR)
	};
}

export async function adminActivity(): Promise<AdminActivity> {
	const t = thresholds(env);
	const [hour, day, week, rec, fastRows, surgeRows, open, viewData, drafts, mcpRows] = await Promise.all([
		counts('1 hour'),
		counts('24 hours'),
		counts('7 days'),
		recent(),
		fast(t.userWrites10Min),
		surges(),
		query<{ n: number | string }>(sql`select count(*)::int as n from report where status = 'open'`),
		views(),
		query<{ n: number | string }>(sql`select count(*)::int as n from project_change where status = 'pending'`),
		query<{ label: string | null; calls: number | string; last_day: string }>(sql`
			select t.label, sum(c.count)::int as calls, to_char(max(c.day), 'YYYY-MM-DD') as last_day
			from mcp_call c left join agent_token t on t.agent_session_id = c.agent_session_id
			where c.day > (now() at time zone 'UTC')::date - 7
			group by c.agent_session_id, t.label order by 2 desc limit 20`)
	]);
	return {
		counts: { hour, day, week },
		recent: rec,
		fast: fastRows,
		surges: surgeRows,
		thresholds: t,
		openReports: num(open[0]?.n),
		draftsWaiting: num(drafts[0]?.n),
		mcp: mcpRows.map((r) => ({ label: r.label || 'Agent', calls: num(r.calls), lastDay: String(r.last_day) })),
		views: viewData,
		alertsOn: Boolean((env.NTFY_TOPIC ?? '').trim())
	};
}
