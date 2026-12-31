import { asCover } from '$lib/project-cover';
import { and, desc, eq, gt, inArray, or } from 'drizzle-orm';
import type { DraftGroupDetail, DraftGroupSummary, UpdateMedia } from '$lib/contracts';
import { db } from '$lib/server/db';
import { project, projectChange } from '$lib/server/db/schema';
import { draftViewer } from './drafts';

/**
 * The owner's drafts grouped by project, for /drafts (the list) and /drafts/[group] (the review).
 * A group is a new-project draft with its update drafts (key `d<draftId>`), an existing project
 * with pending update drafts or a pending edit (`p<projectId>`), or past postups (`postups`).
 * Read only: every change still goes through POST /api/drafts/{id}.
 */

type Row = typeof projectChange.$inferSelect;
type Raw = Record<string, unknown>;
const DONE_DAYS = 30;

export function groupKey(r: Row): string {
	if (r.action === 'create') return `d${r.id}`;
	if (r.projectDraftId) return `d${r.projectDraftId}`;
	if (r.action === 'postup') return 'postups';
	return r.targetProjectId ? `p${r.targetProjectId}` : `x${r.id}`;
}

/** Pending rows plus anything decided in the last 30 days (for the "Done" section and undo). */
async function ownerRows(userId: string): Promise<Row[]> {
	const since = new Date(Date.now() - DONE_DAYS * 864e5);
	return db
		.select()
		.from(projectChange)
		.where(
			and(
				eq(projectChange.userId, userId),
				or(eq(projectChange.status, 'pending'), gt(projectChange.createdAt, since))
			)
		)
		.orderBy(desc(projectChange.createdAt))
		.limit(3000);
}

const mediaOf = (r: Row): UpdateMedia[] => {
	const m = (r.payload as Raw).media;
	return Array.isArray(m) ? (m as UpdateMedia[]) : [];
};
const thumbOf = (m: UpdateMedia[]) => {
	const first = m.find((x) => x.kind === 'image')?.url ?? m.find((x) => x.poster)?.poster;
	return first ?? null;
};
const firstImg = (md: unknown) => {
	const r = /!\[[^\]]*\]\(([^)\s]+)\)/.exec(typeof md === 'string' ? md : '');
	return r ? r[1] : null;
};

function summarize(
	key: string,
	rows: Row[],
	projects: Map<number, typeof project.$inferSelect>
): DraftGroupSummary {
	const create = rows.find((r) => r.action === 'create');
	const projectId =
		create?.targetProjectId ?? rows.find((r) => r.targetProjectId)?.targetProjectId ?? null;
	const real = projectId ? projects.get(projectId) : undefined;
	const pending = rows.filter((r) => r.status === 'pending');
	const updates = rows.filter((r) => r.action === 'status_update');
	const pendingUpdates = updates.filter((r) => r.status === 'pending');
	const dates = updates
		.map((r) => String((r.payload as Raw).occurredAt ?? ''))
		.filter(Boolean)
		.sort();
	const payload = (create?.payload ?? {}) as Raw;
	const last = rows.reduce((m, r) => Math.max(m, (r.updatedAt ?? r.createdAt).getTime()), 0);
	const name =
		key === 'postups'
			? 'Past postups'
			: create
				? String(payload.name ?? 'New project')
				: (real?.name ?? `Project #${projectId}`);
	return {
		key,
		kind: key === 'postups' ? 'postups' : create ? 'new' : 'existing',
		name,
		type: key === 'postups' ? null : String((create ? payload.type : real?.type) ?? '') || null,
		projectId: projectId ?? null,
		// The cover the project (or its draft) has, else the first picture in its updates.
		thumb:
			asCover(create ? payload.cover : real?.coverMedia)?.url ??
			pendingUpdates.map((r) => thumbOf(mediaOf(r))).find(Boolean) ??
			updates.map((r) => thumbOf(mediaOf(r))).find(Boolean) ??
			firstImg(create ? payload.description : real?.description) ??
			null,
		pending: {
			project: pending.filter((r) => r.action === 'create' || r.action === 'update').length,
			updates: pendingUpdates.length,
			withMedia: pendingUpdates.filter((r) => mediaOf(r).length > 0).length,
			postups: pending.filter((r) => r.action === 'postup').length
		},
		total: rows.length,
		from: dates[0] ?? null,
		to: dates.at(-1) ?? null,
		lastAt: last ? new Date(last).toISOString() : null
	};
}

async function load(userId: string) {
	const rows = (await ownerRows(userId)).filter(
		(r) => r.status !== 'published' && r.status !== 'unpublished'
	);
	const byKey = new Map<string, Row[]>();
	for (const r of rows) byKey.set(groupKey(r), [...(byKey.get(groupKey(r)) ?? []), r]);
	const ids = [...new Set(rows.map((r) => r.targetProjectId).filter((n): n is number => !!n))];
	const projects = new Map(
		(ids.length
			? await db
					.select()
					.from(project)
					.where(and(eq(project.userId, userId), inArray(project.id, ids)))
			: []
		).map((p) => [p.id, p])
	);
	return { rows, byKey, projects };
}

const pendingCount = (g: DraftGroupSummary) =>
	g.pending.project + g.pending.updates + g.pending.postups;

/** Most pending first, then most recent. The review's prev/next follow this order. */
export function sortGroups(groups: DraftGroupSummary[]): DraftGroupSummary[] {
	return [...groups].sort(
		(a, b) =>
			pendingCount(b) - pendingCount(a) ||
			(b.lastAt ?? '').localeCompare(a.lastAt ?? '') ||
			a.name.localeCompare(b.name)
	);
}

export async function draftGroups(userId: string): Promise<DraftGroupSummary[]> {
	const { byKey, projects } = await load(userId);
	return sortGroups([...byKey].map(([key, rows]) => summarize(key, rows, projects)));
}

export async function draftGroup(userId: string, key: string): Promise<DraftGroupDetail | null> {
	const { byKey, projects } = await load(userId);
	const rows = byKey.get(key);
	if (!rows) return null;
	const summary = summarize(key, rows, projects);
	const view = await draftViewer(userId, rows);
	const at = (r: Row) =>
		String(
			(r.payload as Raw).occurredAt ?? (r.payload as Raw).startedAt ?? r.createdAt.toISOString()
		);
	const order = sortGroups([...byKey].map(([k, rs]) => summarize(k, rs, projects))).filter(
		(g) => pendingCount(g) > 0 || g.key === key
	);
	const i = order.findIndex((g) => g.key === key);
	const real = summary.projectId ? projects.get(summary.projectId) : undefined;
	return {
		...summary,
		current: real
			? {
					id: real.id,
					name: real.name,
					type: real.type,
					shortDescription: real.shortDescription,
					description: real.description,
					coverMedia: asCover(real.coverMedia),
					active: real.active
				}
			: null,
		projectDrafts: rows.filter((r) => r.action === 'create' || r.action === 'update').map(view),
		updates: rows
			.filter((r) => r.action === 'status_update')
			.sort((a, b) => at(a).localeCompare(at(b)))
			.map(view),
		postups: rows.filter((r) => r.action === 'postup').map(view),
		prev: i > 0 ? order[i - 1].key : null,
		// A finished group sorts after every waiting one, so its "next" is the first group still waiting.
		next:
			pendingCount(summary) === 0
				? (order.find((g) => g.key !== key)?.key ?? null)
				: i >= 0 && i < order.length - 1
					? order[i + 1].key
					: null
	};
}
