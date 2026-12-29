/**
 * Pure rules for the operator's ntfy alerts (docs/activity-alerts.md). No I/O here, so the
 * thresholds and message text are unit-tested; ./alerts.ts does the sending and the counting.
 *
 * A push says only what kind of thing happened and how many. No usernames, nothing a user wrote,
 * no ids: ntfy.sh is a third party. The details are on the admin-only /admin/activity page,
 * which every push links to.
 */

export type ActivityKind = 'signup' | 'postup' | 'project' | 'update';
export type SurgeKind = 'signups' | 'posts' | 'user-writes';
export const SURGE_KINDS: SurgeKind[] = ['signups', 'posts', 'user-writes'];

/** ntfy priorities: 2 is low (no sound), 4 is high, 5 is urgent (buzzes through Do Not Disturb). */
export const PRIORITY = { quiet: 2, summary: 2, report: 4, urgent: 5 } as const;

export type Push = { title: string; body: string; priority: number; tags: string[]; click: string };

export type Thresholds = { signupsPerHour: number; postsPerHour: number; userWrites10Min: number };

export const DEFAULT_THRESHOLDS: Thresholds = {
	signupsPerHour: 5,
	postsPerHour: 20,
	userWrites10Min: 10
};

/** An unset, empty or nonsense value keeps the default, so a typo in Vercel can't silence alerts. */
function positiveInt(raw: string | undefined, fallback: number): number {
	const n = Number(raw);
	return raw && Number.isInteger(n) && n > 0 ? n : fallback;
}

export function thresholds(env: Record<string, string | undefined>): Thresholds {
	return {
		signupsPerHour: positiveInt(env.ALERT_SIGNUPS_PER_HOUR, DEFAULT_THRESHOLDS.signupsPerHour),
		postsPerHour: positiveInt(env.ALERT_POSTS_PER_HOUR, DEFAULT_THRESHOLDS.postsPerHour),
		userWrites10Min: positiveInt(env.ALERT_USER_WRITES_10MIN, DEFAULT_THRESHOLDS.userWrites10Min)
	};
}

/**
 * The brief's wording, kept exact: "more than 5 signups in an hour", "more than 20 posts in an hour",
 * "one account with 10 or more writes in 10 minutes".
 */
export function surgeDue(kind: SurgeKind, count: number, t: Thresholds): boolean {
	if (kind === 'signups') return count > t.signupsPerHour;
	if (kind === 'posts') return count > t.postsPerHour;
	return count >= t.userWrites10Min;
}

/** The admin page every push opens, at the section for that kind. */
export const DASHBOARD = '/admin/activity';

export function dashboardUrl(origin: string, section: string): string {
	return `${origin.replace(/\/+$/, '')}${DASHBOARD}#${section}`;
}

function plural(n: number, one: string, many: string) {
	return `${n} ${n === 1 ? one : many}`;
}

const QUIET: Record<ActivityKind, { title: string; tag: string; one: string; many: string }> = {
	signup: { title: 'New signup', tag: 'wave', one: 'signup', many: 'signups' },
	postup: { title: 'New postup', tag: 'coffee', one: 'postup', many: 'postups' },
	project: { title: 'New project', tag: 'hammer_and_wrench', one: 'project', many: 'projects' },
	update: { title: 'Project update', tag: 'memo', one: 'update', many: 'updates' }
};

/** A quiet push: the kind, and how many of that kind in the last 24 hours. */
export function quietPush(kind: ActivityKind, last24h: number, origin: string): Push {
	const q = QUIET[kind];
	return {
		title: q.title,
		body: `${plural(last24h, q.one, q.many)} in the last 24 hours.`,
		priority: PRIORITY.quiet,
		tags: [q.tag],
		click: dashboardUrl(origin, 'recent')
	};
}

export function surgePush(kind: SurgeKind, count: number, t: Thresholds, origin: string): Push {
	const tags = ['rotating_light'];
	if (kind === 'signups') {
		return {
			title: 'Signup surge',
			body: `Signup surge: ${count} in the last hour (alert above ${t.signupsPerHour}).`,
			priority: PRIORITY.urgent,
			tags,
			click: dashboardUrl(origin, 'counts')
		};
	}
	if (kind === 'posts') {
		return {
			title: 'Posting surge',
			body: `Posting surge: ${count} postups, projects and updates in the last hour (alert above ${t.postsPerHour}).`,
			priority: PRIORITY.urgent,
			tags,
			click: dashboardUrl(origin, 'counts')
		};
	}
	return {
		title: 'One account is writing fast',
		body: `One account made ${count} posts in 10 minutes (alert at ${t.userWrites10Min}).`,
		priority: PRIORITY.urgent,
		tags,
		click: dashboardUrl(origin, 'fast')
	};
}

/** Optional (ALERT_VIEWS_PER_HOUR): page views in the last hour, all pages together. */
export function viewsSpikePush(count: number, limit: number, origin: string): Push {
	return {
		title: 'Views spike',
		body: `Views spike: ${count} page views in the last hour (alert above ${limit}).`,
		priority: PRIORITY.report,
		tags: ['chart_with_upwards_trend'],
		click: dashboardUrl(origin, 'views')
	};
}

/** Agent drafts waiting for the owner. Counts only; opens the review screen, not the admin page. */
export function draftsPush(waiting: number, origin: string): Push {
	return {
		title: 'Drafts waiting',
		body: `${plural(waiting, 'draft', 'drafts')} waiting for review.`,
		priority: PRIORITY.quiet,
		tags: ['inbox_tray'],
		click: `${origin.replace(/\/+$/, '')}/drafts`
	};
}

export function reportPush(open: number, origin: string): Push {
	return {
		title: 'New report',
		body: `${plural(open, 'open report', 'open reports')} to review.`,
		priority: PRIORITY.report,
		tags: ['triangular_flag_on_post'],
		click: dashboardUrl(origin, 'reports')
	};
}

export type DailyCounts = { signups: number; postups: number; projects: number; updates: number };

/** Uploads today, megabytes stored, and how many unused files the cleanup deleted. */
export type MediaCounts = { uploads: number; mbStored: number; cleaned: number };

export function dailyPush(c: DailyCounts, origin: string, m?: MediaCounts): Push {
	const total = c.signups + c.postups + c.projects + c.updates;
	const base =
		total === 0
			? 'Still quiet: no signups, postups, projects or updates in the last 24 hours.'
			: `Last 24 hours: ${plural(c.signups, 'signup', 'signups')}, ${plural(c.postups, 'postup', 'postups')}, ${plural(c.projects, 'project', 'projects')}, ${plural(c.updates, 'update', 'updates')}.`;
	const body = m
		? `${base}\nMedia: ${plural(m.uploads, 'upload', 'uploads')} today, ${m.mbStored} MB stored, ${plural(m.cleaned, 'unused file', 'unused files')} cleaned up.`
		: base;
	return {
		title: 'PostUp daily summary',
		body,
		priority: PRIORITY.summary,
		tags: ['bar_chart'],
		click: dashboardUrl(origin, 'counts')
	};
}

/** ntfy takes the title, priority, tags and click link as query parameters, which carry UTF-8 safely (headers do not). */
export function ntfyRequest(
	base: string,
	topic: string,
	p: Push,
	token?: string
): { url: string; init: RequestInit } {
	const q = new URLSearchParams({ title: p.title, priority: String(p.priority) });
	if (p.tags.length) q.set('tags', p.tags.join(','));
	q.set('click', p.click);
	const headers: Record<string, string> = { 'content-type': 'text/plain; charset=utf-8' };
	if (token) headers.authorization = `Bearer ${token}`;
	return {
		url: `${base.replace(/\/+$/, '')}/${encodeURIComponent(topic)}?${q}`,
		init: { method: 'POST', headers, body: p.body }
	};
}

/** The site-wide daily upload budget is used up; uploads return 503 until tomorrow (UTC). */
export function uploadsPausedPush(origin: string): Push {
	return {
		title: 'Uploads paused for today',
		body: 'The site-wide daily upload budget is used up. New uploads are refused until midnight UTC. Raise UPLOAD_DAILY_MAX or UPLOAD_DAILY_MB if this is expected.',
		priority: PRIORITY.urgent,
		tags: ['warning'],
		click: dashboardUrl(origin, 'counts')
	};
}
