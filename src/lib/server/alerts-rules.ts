/**
 * Pure rules for the operator's ntfy alerts (docs/activity-alerts.md). No I/O here, so the
 * thresholds and message text are unit-tested; ./alerts.ts does the sending and the counting.
 */

export type ActivityKind = 'signup' | 'postup' | 'project' | 'update';
export type SurgeKind = 'signups' | 'posts' | 'user-writes';

/** ntfy priorities: 2 is low (no sound), 4 is high, 5 is urgent (buzzes through Do Not Disturb). */
export const PRIORITY = { quiet: 2, summary: 2, report: 4, urgent: 5 } as const;

export type Push = {
	title: string;
	body: string;
	priority: number;
	tags: string[];
	click?: string;
};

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

/** Collapse whitespace and cut to `max` characters (not UTF-16 units), ending in an ellipsis. */
export function cut(text: string, max = 120): string {
	const flat = text.replace(/\s+/g, ' ').trim();
	const chars = [...flat];
	return chars.length <= max
		? flat
		: chars
				.slice(0, max - 1)
				.join('')
				.trimEnd() + '…';
}

/** Images are stored as markdown in descriptions and update notes; the push shows words only. */
function words(text: string | null | undefined): string {
	return (text ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
}

const LABEL: Record<ActivityKind, { title: string; tag: string }> = {
	signup: { title: 'New signup', tag: 'wave' },
	postup: { title: 'New postup', tag: 'coffee' },
	project: { title: 'New project', tag: 'hammer_and_wrench' },
	update: { title: 'Project update', tag: 'memo' }
};

export function siteUrl(origin: string, path: string): string {
	return origin.replace(/\/+$/, '') + path;
}

/**
 * A quiet push. Only the username and what they posted: never an email, provider id, IP,
 * place, neighborhood or coordinates.
 */
export function quietPush(
	kind: ActivityKind,
	a: { username: string; text?: string | null; path: string },
	origin: string
): Push {
	const said = cut(words(a.text));
	const body =
		kind === 'signup'
			? `@${a.username} signed up`
			: said
				? `@${a.username}: ${said}`
				: `@${a.username}`;
	return {
		title: LABEL[kind].title,
		body: cut(body),
		priority: PRIORITY.quiet,
		tags: [LABEL[kind].tag],
		click: siteUrl(origin, a.path)
	};
}

export function surgePush(
	kind: SurgeKind,
	count: number,
	t: Thresholds,
	origin: string,
	username?: string
): Push {
	const tags = ['rotating_light'];
	if (kind === 'signups') {
		return {
			title: 'Signup surge',
			body: `${count} signups in the last hour (alert above ${t.signupsPerHour}).`,
			priority: PRIORITY.urgent,
			tags,
			click: siteUrl(origin, '/')
		};
	}
	if (kind === 'posts') {
		return {
			title: 'Posting surge',
			body: `${count} postups, projects and updates in the last hour (alert above ${t.postsPerHour}).`,
			priority: PRIORITY.urgent,
			tags,
			click: siteUrl(origin, '/')
		};
	}
	return {
		title: 'One account is writing fast',
		body: `@${username} made ${count} postups, projects and updates in 10 minutes (alert at ${t.userWrites10Min}).`,
		priority: PRIORITY.urgent,
		tags,
		click: siteUrl(origin, `/u/${encodeURIComponent(username ?? '')}`)
	};
}

export function reportPush(
	r: { reporter: string; targetType: string; reason: string; details?: string | null },
	origin: string
): Push {
	const reason = r.reason.replace(/_/g, ' ');
	const details = r.details ? `: ${cut(r.details, 80)}` : '';
	return {
		title: 'New report',
		body: cut(`@${r.reporter} reported a ${r.targetType} as ${reason}${details}`),
		priority: PRIORITY.report,
		tags: ['triangular_flag_on_post'],
		click: siteUrl(origin, '/admin/reports')
	};
}

export type DailyCounts = { signups: number; postups: number; projects: number; updates: number };

function plural(n: number, one: string, many: string) {
	return `${n} ${n === 1 ? one : many}`;
}

export function dailyPush(c: DailyCounts, origin: string): Push {
	const total = c.signups + c.postups + c.projects + c.updates;
	const body =
		total === 0
			? 'Still quiet: no signups, postups, projects or updates in the last 24 hours.'
			: `Last 24 hours: ${plural(c.signups, 'signup', 'signups')}, ${plural(c.postups, 'postup', 'postups')}, ${plural(c.projects, 'project', 'projects')}, ${plural(c.updates, 'update', 'updates')}.`;
	return {
		title: 'PostUp daily summary',
		body,
		priority: PRIORITY.summary,
		tags: ['bar_chart'],
		click: siteUrl(origin, '/')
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
	if (p.click) q.set('click', p.click);
	const headers: Record<string, string> = { 'content-type': 'text/plain; charset=utf-8' };
	if (token) headers.authorization = `Bearer ${token}`;
	return {
		url: `${base.replace(/\/+$/, '')}/${encodeURIComponent(topic)}?${q}`,
		init: { method: 'POST', headers, body: p.body }
	};
}

/** What a new project's push says: its name, and the one-line description when it adds something. */
export function projectText(p: { name: string; shortDescription?: string | null }): string {
	const short = (p.shortDescription ?? '').trim();
	return short && short !== p.name ? `${p.name}: ${short}` : p.name;
}

/** What an update's push says: the title and pitch line, falling back to the notes. */
export function updateText(u: {
	pitch?: string | null;
	title?: string | null;
	body?: string | null;
}): string {
	const head = [u.title, u.pitch].map((s) => (s ?? '').trim()).filter(Boolean);
	return head.length ? head.join(': ') : (u.body ?? '');
}
