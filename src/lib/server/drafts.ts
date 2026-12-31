import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { cleanPitch, type ProjectCover, type UpdateMedia } from '$lib/contracts';
import { db } from '$lib/server/db';
import {
	agentToken,
	place,
	post,
	project,
	projectChange,
	projectStatus,
	user
} from '$lib/server/db/schema';
import { query } from '$lib/server/db/rows';
import { alertActivity, alertDraftsWaiting } from '$lib/server/alerts';

/**
 * Agent drafts (docs/agent-drafts.md). An agent stages a project, a project change, an update or
 * a past postup; nothing reaches a public table until the owner accepts it. A draft is a
 * project_change row:
 *   pending -> applied (accepted) | rejected | withdrawn (by the agent)
 *   published (an auto-published update) -> unpublished (owner undo)
 * `payload` is always the latest version. `edits` holds what the owner changed; once it is set,
 * agent edits are refused (409) so the owner's changes are never overwritten silently.
 */

export type DraftAction = 'create' | 'update' | 'status_update' | 'postup';
export const DRAFT_ACTIONS: DraftAction[] = ['create', 'update', 'status_update', 'postup'];
export type DraftStatus =
	| 'pending'
	| 'applied'
	| 'rejected'
	| 'withdrawn'
	| 'published'
	| 'unpublished';
export type Revision = { at: string; by: 'agent' | 'owner'; fields: string[]; note?: string };
export type Agent = {
	userId: string;
	agentSessionId: string;
	tokenId: string;
	scope: 'projects' | 'status' | 'read';
	autoPublish: boolean;
};
export type Fail = { error: string; status: number; code?: string };

const PROJECT_TYPES = new Set(['software', 'art', 'writing', 'business', 'activities']);
const MAX_POSTUP_HOURS = 12;

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : undefined);

/**
 * Check a draft's fields. `partial` is for edits: only the fields given are checked and returned.
 * Returns the cleaned fields, or an error the API can show the agent or owner as is.
 */
export async function cleanFields(
	action: DraftAction,
	raw: Raw,
	userId: string,
	partial = false
): Promise<Raw | Fail> {
	const out: Raw = {};
	const has = (k: string) => raw[k] !== undefined;
	const bad = (error: string): Fail => ({ error, status: 400 });

	if (action === 'create' || action === 'update') {
		if (has('name') || (action === 'create' && !partial)) {
			const name = str(raw.name) ?? '';
			if (!name) return bad('name is required');
			if (name.length > 80) return bad('Keep the name under 80 characters');
			out.name = name;
		}
		if (has('type')) {
			const type = str(raw.type) ?? '';
			if (!PROJECT_TYPES.has(type))
				return bad(`type must be one of ${[...PROJECT_TYPES].join(', ')}`);
			out.type = type;
		} else if (action === 'create' && !partial) out.type = 'software';
		for (const k of ['shortDescription', 'description'] as const) {
			if (!has(k)) continue;
			const v = str(raw[k]);
			if (v === undefined) return bad(`${k} must be text`);
			if (v.length > (k === 'shortDescription' ? 200 : 20000)) return bad(`${k} is too long`);
			out[k] = v;
		}
		if (has('cover')) {
			// A picture already uploaded to our storage ({url, alt?}); null clears it on an edit.
			const { resolveCover } = await import('./media');
			const cover = await resolveCover(userId, raw.cover);
			if (cover && 'error' in cover) return cover;
			out.cover = cover;
		}
		if (action === 'update' && has('active')) {
			if (typeof raw.active !== 'boolean') return bad('active must be true or false');
			out.active = raw.active;
		}
		if (action === 'create' && !partial) {
			out.shortDescription = (out.shortDescription as string) || (out.name as string);
			out.description = (out.description as string) || (out.shortDescription as string);
		}
		if (action === 'update' && !partial && Object.keys(out).length === 0)
			return bad('No supported fields provided');
		return out;
	}

	if (action === 'status_update') {
		if (has('body') || has('notes') || !partial) {
			const body = str(raw.body) ?? str(raw.notes) ?? '';
			if (!body) return bad('body (text) is required');
			if (body.length > 20000) return bad('body is too long');
			out.body = body;
		}
		if (has('title')) out.title = str(raw.title) || null;
		if (has('article')) {
			if (raw.article === null) out.article = null;
			else {
				const article = str(raw.article);
				if (article === undefined) return bad('article must be text (markdown)');
				if (article.length > 20000) return bad('article is too long');
				out.article = article || null;
			}
		}
		if (has('media')) {
			// Every URL must be one of this user's own uploads (request_media_upload); each is checked once.
			const { resolveMediaList } = await import('./media');
			const media = await resolveMediaList(userId, raw.media);
			if (isFail(media)) return media;
			out.media = media;
		}
		if (has('pitch')) {
			const p = str(raw.pitch);
			if (p) {
				const pitch = cleanPitch(p);
				if (!pitch.ok) return bad(pitch.error);
				out.pitch = pitch.pitch;
			} else out.pitch = null;
		}
		if (has('occurredAt') || !partial) {
			const at = str(raw.occurredAt) ? new Date(str(raw.occurredAt)!) : new Date();
			if (Number.isNaN(at.getTime())) return bad('occurredAt must be an ISO 8601 timestamp');
			out.occurredAt = at.toISOString();
		}
		return out;
	}

	// postup: a past session at a cafe. Never a live "here now" post.
	if (has('placeId') || !partial) {
		const placeId = Number(raw.placeId);
		if (!Number.isInteger(placeId) || placeId <= 0)
			return bad('placeId is required (GET /api/agent/places)');
		const [cafe] = await db.select({ id: place.id }).from(place).where(eq(place.id, placeId));
		if (!cafe) return bad('placeId is not a known place');
		out.placeId = placeId;
	}
	if (has('activity') || !partial) {
		const activity = str(raw.activity) ?? '';
		if (!activity) return bad('activity is required');
		if (activity.length > 140) return bad('Keep the activity under 140 characters');
		out.activity = activity;
	}
	if (has('startedAt') || !partial) {
		const at = new Date(str(raw.startedAt) ?? '');
		if (Number.isNaN(at.getTime())) return bad('startedAt must be an ISO 8601 timestamp');
		if (at.getTime() > Date.now())
			return bad('Postup drafts are for past sessions only; startedAt is in the future');
		out.startedAt = at.toISOString();
	}
	if (has('hours') || !partial) {
		const hours = raw.hours === undefined ? 2 : Number(raw.hours);
		if (!Number.isInteger(hours) || hours < 1 || hours > MAX_POSTUP_HOURS)
			return bad(`hours must be a whole number from 1 to ${MAX_POSTUP_HOURS}`);
		out.hours = hours;
	}
	if (has('projectId')) {
		if (raw.projectId === null) out.projectId = null;
		else {
			const projectId = Number(raw.projectId);
			const [mine] = Number.isInteger(projectId)
				? await db
						.select({ id: project.id })
						.from(project)
						.where(and(eq(project.id, projectId), eq(project.userId, userId)))
				: [];
			if (!mine) return bad('projectId is not one of your projects');
			out.projectId = projectId;
		}
	}
	return out;
}

const isFail = (v: unknown): v is Fail =>
	!!v && typeof v === 'object' && 'error' in v && 'status' in v;

const mediaOf = (f: Raw): UpdateMedia[] | null =>
	Array.isArray(f.media) && f.media.length ? (f.media as UpdateMedia[]) : null;

async function ownProject(userId: string, id: number | null) {
	if (!id) return null;
	const [row] = await db
		.select()
		.from(project)
		.where(and(eq(project.id, id), eq(project.userId, userId)));
	return row ?? null;
}

/** Which scope may stage which kind. Status-scoped tokens only write updates. */
export function scopeAllows(scope: Agent['scope'], action: DraftAction): boolean {
	if (scope === 'read') return false;
	if (scope === 'status') return action === 'status_update';
	return true;
}

export type StageResult =
	| { draft: typeof projectChange.$inferSelect; published?: { projectStatusId: number } }
	| Fail;

/** Stage a draft for the owner to review. An update from an auto-publish token goes live instead, and is logged as "published". */
export async function stageDraft(
	agent: Agent,
	action: DraftAction,
	raw: Raw,
	targetProjectId: number | null = null,
	projectDraftId: number | null = null
): Promise<StageResult> {
	if (!scopeAllows(agent.scope, action))
		return { error: `A ${agent.scope}-scoped token cannot stage ${action} drafts`, status: 403 };
	// An update for a project that is still a draft: it waits on that draft (see acceptDraft).
	let parent: number | null = null;
	if (projectDraftId !== null) {
		if (action !== 'status_update')
			return { error: 'Only update drafts can belong to a project draft', status: 400 };
		if (targetProjectId !== null)
			return { error: 'Send projectId or projectDraftId, not both', status: 400 };
		const draft = await ownersDraft(agent.userId, projectDraftId);
		if (!draft || draft.action !== 'create')
			return { error: 'Project draft not found (projectDraftId is the id of a new-project draft)', status: 404 };
		if (draft.status === 'applied' && draft.targetProjectId) targetProjectId = draft.targetProjectId;
		else if (draft.status === 'pending') parent = draft.id;
		else
			return { error: `That project draft was ${draft.status}; draft the project again first`, status: 409 };
	}
	if (action === 'update' || (action === 'status_update' && parent === null)) {
		if (!(await ownProject(agent.userId, targetProjectId)))
			return { error: 'Project not found or not owned by user', status: 404 };
	}
	const fields = await cleanFields(action, raw, agent.userId);
	if (isFail(fields)) return fields;
	const now = new Date();

	if (action === 'status_update' && agent.autoPublish && parent === null) {
		const [row] = await db
			.insert(projectStatus)
			.values({
				projectId: targetProjectId!,
				pitch: (fields.pitch as string | null) ?? null,
				title: (fields.title as string | null) ?? null,
				body: fields.body as string,
				media: mediaOf(fields),
				article: (fields.article as string | null | undefined) ?? null,
				occurredAt: new Date(fields.occurredAt as string)
			})
			.returning();
		await db.update(project).set({ updatedAt: now }).where(eq(project.id, targetProjectId!));
		const [draft] = await db
			.insert(projectChange)
			.values({
				userId: agent.userId,
				agentSessionId: agent.agentSessionId,
				action,
				targetProjectId,
				payload: { ...fields, projectStatusId: row.id },
				status: 'published',
				reviewedAt: now,
				updatedAt: now
			})
			.returning();
		alertActivity('update', { userId: agent.userId });
		return { draft, published: { projectStatusId: row.id } };
	}

	const [draft] = await db
		.insert(projectChange)
		.values({
			userId: agent.userId,
			agentSessionId: agent.agentSessionId,
			action,
			targetProjectId,
			projectDraftId: parent,
			payload: fields,
			updatedAt: now
		})
		.returning();
	alertDraftsWaiting();
	return { draft };
}

/**
 * The project draft's pending updates go with it: withdrawn when it is rejected or withdrawn,
 * with a note in their revisions saying why. Returns how many.
 */
async function withdrawChildren(projectDraftId: number, by: 'agent' | 'owner', note: string) {
	const now = new Date();
	const children = await db
		.select({ id: projectChange.id, revisions: projectChange.revisions })
		.from(projectChange)
		.where(and(eq(projectChange.projectDraftId, projectDraftId), eq(projectChange.status, 'pending')));
	for (const c of children) {
		await db
			.update(projectChange)
			.set({
				status: 'withdrawn',
				reviewedAt: now,
				updatedAt: now,
				revisions: [...(c.revisions ?? []), { at: now.toISOString(), by, fields: [], note }]
			})
			.where(and(eq(projectChange.id, c.id), eq(projectChange.status, 'pending')));
	}
	return children.length;
}

async function agentsDraft(agent: Agent, id: number) {
	const [row] = await db
		.select()
		.from(projectChange)
		.where(
			and(
				eq(projectChange.id, id),
				eq(projectChange.userId, agent.userId),
				eq(projectChange.agentSessionId, agent.agentSessionId)
			)
		);
	return row ?? null;
}

/** An agent changes its own pending draft. Refused once the owner has edited it. */
export async function agentEditDraft(
	agent: Agent,
	id: number,
	raw: Raw
): Promise<{ draft: typeof projectChange.$inferSelect } | Fail> {
	if (agent.scope === 'read') return { error: 'A read-only grant cannot change drafts', status: 403 };
	const row = await agentsDraft(agent, id);
	if (!row) return { error: 'Draft not found', status: 404 };
	if (row.status !== 'pending')
		return { error: `Draft is ${row.status}; only pending drafts can change`, status: 409 };
	if (row.edits)
		return {
			error: 'The owner has edited this draft. Ask them, or withdraw it and stage a new one.',
			status: 409
		};
	const fields = await cleanFields(row.action as DraftAction, raw, agent.userId, true);
	if (isFail(fields)) return fields;
	const changed = Object.keys(fields);
	if (!changed.length) return { error: 'No supported fields provided', status: 400 };
	const now = new Date();
	const revisions = [
		...(row.revisions ?? []),
		{ at: now.toISOString(), by: 'agent' as const, fields: changed }
	];
	// The edits-is-null guard makes a racing owner edit win: the agent's update then changes nothing.
	const [draft] = await db
		.update(projectChange)
		.set({ payload: { ...(row.payload as Raw), ...fields }, revisions, updatedAt: now })
		.where(
			and(
				eq(projectChange.id, id),
				eq(projectChange.status, 'pending'),
				sql`${projectChange.edits} is null`
			)
		)
		.returning();
	if (!draft)
		return {
			error: 'The owner has edited this draft. Ask them, or withdraw it and stage a new one.',
			status: 409
		};
	return { draft };
}

export async function withdrawDraft(
	agent: Agent,
	id: number
): Promise<{ draft: typeof projectChange.$inferSelect } | Fail> {
	if (agent.scope === 'read') return { error: 'A read-only grant cannot change drafts', status: 403 };
	const row = await agentsDraft(agent, id);
	if (!row) return { error: 'Draft not found', status: 404 };
	const now = new Date();
	const [draft] = await db
		.update(projectChange)
		.set({ status: 'withdrawn', reviewedAt: now, updatedAt: now })
		.where(and(eq(projectChange.id, id), eq(projectChange.status, 'pending')))
		.returning();
	if (!draft)
		return { error: `Draft is ${row.status}; only pending drafts can be withdrawn`, status: 409 };
	if (row.action === 'create')
		await withdrawChildren(id, 'agent', 'Withdrawn with its project draft');
	return { draft };
}

async function ownersDraft(userId: string, id: number) {
	const [row] = await db
		.select()
		.from(projectChange)
		.where(and(eq(projectChange.id, id), eq(projectChange.userId, userId)));
	return row ?? null;
}

/** Owner saves edits without accepting. From then on the agent can't edit this draft. */
export async function ownerSaveDraft(
	userId: string,
	id: number,
	raw: Raw
): Promise<{ draft: typeof projectChange.$inferSelect } | Fail> {
	const row = await ownersDraft(userId, id);
	if (!row) return { error: 'Draft not found', status: 404 };
	if (row.status !== 'pending') return { error: `Draft is already ${row.status}`, status: 409 };
	const fields = await cleanFields(row.action as DraftAction, raw, userId, true);
	if (isFail(fields)) return fields;
	const changed = Object.keys(fields);
	if (!changed.length) return { draft: row };
	const now = new Date();
	const [draft] = await db
		.update(projectChange)
		.set({
			payload: { ...(row.payload as Raw), ...fields },
			edits: { ...(row.edits ?? {}), ...fields },
			revisions: [
				...(row.revisions ?? []),
				{ at: now.toISOString(), by: 'owner', fields: changed }
			],
			updatedAt: now
		})
		.where(and(eq(projectChange.id, id), eq(projectChange.status, 'pending')))
		.returning();
	if (!draft) return { error: 'Draft changed while you were editing; reload', status: 409 };
	return { draft };
}

export type AcceptResult =
	| {
			status: 'applied';
			draft: typeof projectChange.$inferSelect;
			project?: unknown;
			projectStatus?: unknown;
			postup?: { id: number };
	  }
	| Fail;

/**
 * Owner accepts, optionally with edits. The status flips from pending first, so a second accept
 * (or an agent withdraw) racing this one gets 409 instead of publishing twice.
 */
export async function acceptDraft(
	userId: string,
	id: number,
	rawEdits?: Raw | null
): Promise<AcceptResult> {
	const row = await ownersDraft(userId, id);
	if (!row) return { error: 'Change not found', status: 404 };
	if (row.status !== 'pending') return { error: `Change is already ${row.status}`, status: 409 };
	const action = row.action as DraftAction;
	if (!DRAFT_ACTIONS.includes(action))
		return { error: `Unknown draft kind ${row.action}`, status: 422 };

	let payload = row.payload as Raw;
	let edits = row.edits ?? null;
	let revisions = row.revisions ?? [];
	const now = new Date();
	if (rawEdits && Object.keys(rawEdits).length) {
		const fields = await cleanFields(action, rawEdits, userId, true);
		if (isFail(fields)) return fields;
		if (Object.keys(fields).length) {
			payload = { ...payload, ...fields };
			edits = { ...(edits ?? {}), ...fields };
			revisions = [
				...revisions,
				{ at: now.toISOString(), by: 'owner', fields: Object.keys(fields) }
			];
		}
	}
	// Re-check the whole draft as it will publish (an old row, or a place deleted since).
	const full = await cleanFields(action, payload, userId);
	if (isFail(full)) return { error: `Staged draft is not valid: ${full.error}`, status: 422 };

	let targetId = row.targetProjectId;
	if (action === 'status_update' && !targetId && row.projectDraftId) {
		const parent = await ownersDraft(userId, row.projectDraftId);
		const name = parent ? String((parent.payload as Raw).name ?? 'the new project') : 'the new project';
		if (parent?.status === 'pending')
			return {
				error: `Approve the project draft "${name}" first; this update is for that project`,
				code: 'project_draft_pending',
				status: 409
			};
		if (parent?.status !== 'applied' || !parent.targetProjectId)
			return { error: `The project draft "${name}" was ${parent?.status ?? 'deleted'}`, status: 409 };
		targetId = parent.targetProjectId;
	}
	if (action === 'update' || action === 'status_update') {
		if (!(await ownProject(userId, targetId)))
			return { error: 'Target project no longer exists', status: 404 };
	}

	const [claimed] = await db
		.update(projectChange)
		.set({ status: 'applied', reviewedAt: now, updatedAt: now, payload, edits, revisions, targetProjectId: targetId })
		.where(and(eq(projectChange.id, id), eq(projectChange.status, 'pending')))
		.returning();
	if (!claimed) return { error: 'Change is no longer pending', status: 409 };

	try {
		if (action === 'create') {
			const [created] = await db
				.insert(project)
				.values({
					name: full.name as string,
					type: full.type as string,
					shortDescription: full.shortDescription as string,
					description: full.description as string,
					coverMedia: (full.cover as ProjectCover | null | undefined) ?? null,
					userId
				})
				.returning();
			await db
				.update(projectChange)
				.set({ targetProjectId: created.id })
				.where(eq(projectChange.id, id));
			// Its update drafts now point at the real project and stay pending for their own review.
			await db
				.update(projectChange)
				.set({ targetProjectId: created.id, updatedAt: now })
				.where(and(eq(projectChange.projectDraftId, id), eq(projectChange.status, 'pending')));
			alertActivity('project', { userId });
			return {
				status: 'applied',
				draft: { ...claimed, targetProjectId: created.id },
				project: created
			};
		}
		if (action === 'update') {
			const fields: Raw = { updatedAt: now };
			for (const k of ['name', 'type', 'shortDescription', 'description', 'active'])
				if (k in payload) fields[k] = payload[k];
			if ('cover' in payload) fields.coverMedia = payload.cover ?? null;
			const [updated] = await db
				.update(project)
				.set(fields)
				.where(eq(project.id, row.targetProjectId!))
				.returning();
			return { status: 'applied', draft: claimed, project: updated };
		}
		if (action === 'status_update') {
			const [inserted] = await db
				.insert(projectStatus)
				.values({
					projectId: targetId!,
					pitch: (full.pitch as string | null) ?? null,
					title: (full.title as string | null) ?? null,
					body: full.body as string,
					media: mediaOf(full),
					article: (full.article as string | null | undefined) ?? null,
					occurredAt: new Date(full.occurredAt as string)
				})
				.returning();
			await db.update(project).set({ updatedAt: now }).where(eq(project.id, targetId!));
			alertActivity('update', { userId });
			return { status: 'applied', draft: claimed, projectStatus: inserted };
		}
		// postup: published as an ended session, exactly as written. Never live.
		const [cafe] = await db
			.select()
			.from(place)
			.where(eq(place.id, full.placeId as number));
		const [owner] = await db
			.select({ username: user.username })
			.from(user)
			.where(eq(user.id, userId));
		const start = new Date(full.startedAt as string);
		const hours = full.hours as number;
		const end = new Date(Math.min(start.getTime() + hours * 3600e3, now.getTime()));
		const [created] = await db
			.insert(post)
			.values({
				userId,
				name: owner?.username ?? 'someone',
				activity: full.activity as string,
				location: cafe.name,
				latitude: cafe.latitude,
				longitude: cafe.longitude,
				hours,
				placeId: cafe.id,
				projectId: (full.projectId as number | null | undefined) ?? null,
				joinMode: 'open',
				startTime: start,
				endsAt: end,
				status: 'ended'
			})
			.returning();
		alertActivity('postup', { userId });
		return { status: 'applied', draft: claimed, postup: { id: created.id } };
	} catch (err) {
		// Publishing failed: put the draft back so the owner can try again.
		await db
			.update(projectChange)
			.set({ status: 'pending', reviewedAt: null })
			.where(eq(projectChange.id, id));
		throw err;
	}
}

export async function rejectDraft(
	userId: string,
	id: number
): Promise<{ status: 'rejected'; withdrawn: number } | Fail> {
	const row = await ownersDraft(userId, id);
	if (!row) return { error: 'Change not found', status: 404 };
	const now = new Date();
	const [done] = await db
		.update(projectChange)
		.set({ status: 'rejected', reviewedAt: now, updatedAt: now })
		.where(and(eq(projectChange.id, id), eq(projectChange.status, 'pending')))
		.returning();
	if (!done) return { error: `Change is already ${row.status}`, status: 409 };
	const withdrawn =
		row.action === 'create'
			? await withdrawChildren(id, 'owner', REJECTED_WITH_PROJECT)
			: 0;
	return { status: 'rejected', withdrawn };
}

const REJECTED_WITH_PROJECT = 'Withdrawn because its project draft was rejected';

/**
 * Owner undoes a reject: the draft is pending again. Reopening a project draft also brings back
 * the updates that its reject withdrew (only those, not ones the agent withdrew itself).
 */
export async function reopenDraft(
	userId: string,
	id: number
): Promise<{ status: 'pending'; reopened: number } | Fail> {
	const row = await ownersDraft(userId, id);
	if (!row) return { error: 'Change not found', status: 404 };
	if (row.projectDraftId) {
		const parent = await ownersDraft(userId, row.projectDraftId);
		if (parent && parent.status !== 'pending' && parent.status !== 'applied')
			return { error: `Its project draft is ${parent.status}; reopen that first`, status: 409 };
	}
	const now = new Date();
	const [done] = await db
		.update(projectChange)
		.set({
			status: 'pending',
			reviewedAt: null,
			updatedAt: now,
			revisions: [...(row.revisions ?? []), { at: now.toISOString(), by: 'owner', fields: [], note: 'Reopened' }]
		})
		.where(and(eq(projectChange.id, id), eq(projectChange.status, 'rejected')))
		.returning();
	if (!done) return { error: `Only a rejected draft can be reopened; this one is ${row.status}`, status: 409 };
	let reopened = 0;
	if (row.action === 'create') {
		const kids = await db
			.select({ id: projectChange.id, revisions: projectChange.revisions })
			.from(projectChange)
			.where(and(eq(projectChange.projectDraftId, id), eq(projectChange.status, 'withdrawn')));
		for (const k of kids) {
			if (k.revisions?.at(-1)?.note !== REJECTED_WITH_PROJECT) continue;
			await db
				.update(projectChange)
				.set({
					status: 'pending',
					reviewedAt: null,
					updatedAt: now,
					revisions: [...(k.revisions ?? []), { at: now.toISOString(), by: 'owner', fields: [], note: 'Reopened with its project draft' }]
				})
				.where(and(eq(projectChange.id, k.id), eq(projectChange.status, 'withdrawn')));
			reopened++;
		}
	}
	return { status: 'pending', reopened };
}

/** Owner undoes an auto-published update: the update is deleted from the project. */
export async function unpublishDraft(
	userId: string,
	id: number
): Promise<{ status: 'unpublished' } | Fail> {
	const row = await ownersDraft(userId, id);
	if (!row) return { error: 'Change not found', status: 404 };
	const now = new Date();
	const [done] = await db
		.update(projectChange)
		.set({ status: 'unpublished', updatedAt: now })
		.where(and(eq(projectChange.id, id), eq(projectChange.status, 'published')))
		.returning();
	if (!done)
		return {
			error: `Only a published update can be unpublished; this one is ${row.status}`,
			status: 409
		};
	const statusId = Number((row.payload as Raw).projectStatusId);
	if (
		Number.isInteger(statusId) &&
		row.targetProjectId &&
		(await ownProject(userId, row.targetProjectId))
	) {
		await db
			.delete(projectStatus)
			.where(and(eq(projectStatus.id, statusId), eq(projectStatus.projectId, row.targetProjectId)));
	}
	return { status: 'unpublished' };
}

export async function pendingDraftCount(userId: string): Promise<number> {
	const [r] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(projectChange)
		.where(and(eq(projectChange.userId, userId), eq(projectChange.status, 'pending')));
	return Number(r?.n ?? 0);
}

/** Every user's waiting drafts, for the operator's ntfy push and /admin/activity. */
export async function allPendingDraftCount(): Promise<number> {
	const [r] = await query<{ n: number | string }>(
		sql`select count(*)::int as n from project_change where status = 'pending'`
	);
	return Number(r?.n ?? 0);
}

/** The owner's review list: pending drafts, then the last 20 auto-published updates. */
export async function ownerDrafts(userId: string) {
	const [pending, published] = await Promise.all([
		db
			.select()
			.from(projectChange)
			.where(and(eq(projectChange.userId, userId), eq(projectChange.status, 'pending')))
			.orderBy(desc(projectChange.createdAt)),
		db
			.select()
			.from(projectChange)
			.where(
				and(
					eq(projectChange.userId, userId),
					inArray(projectChange.status, ['published', 'unpublished'])
				)
			)
			.orderBy(desc(projectChange.createdAt))
			.limit(20)
	]);
	const view = await draftViewer(userId, [...pending, ...published]);
	return { pending: pending.map(view), published: published.map(view) };
}

/** Builds the owner's view of draft rows: agent label, project and place names, review state. */
export async function draftViewer(userId: string, rows: (typeof projectChange.$inferSelect)[]) {
	const sessions = [...new Set(rows.map((r) => r.agentSessionId))];
	const projectIds = [
		...new Set(rows.map((r) => r.targetProjectId).filter((n): n is number => !!n))
	];
	const placeIds = [
		...new Set(
			rows
				.map((r) => Number((r.payload as Raw).placeId))
				.filter((n) => Number.isInteger(n) && n > 0)
		)
	];
	const postupProjectIds = rows
		.map((r) => Number((r.payload as Raw).projectId))
		.filter((n) => Number.isInteger(n) && n > 0);
	const [tokens, projects, places] = await Promise.all([
		sessions.length
			? db
					.select({
						agentSessionId: agentToken.agentSessionId,
						label: agentToken.label,
						scope: agentToken.scope,
						autoPublish: agentToken.autoPublish,
						createdAt: agentToken.createdAt
					})
					.from(agentToken)
					.where(and(eq(agentToken.userId, userId), inArray(agentToken.agentSessionId, sessions)))
			: [],
		projectIds.length || postupProjectIds.length
			? db
					.select({ id: project.id, name: project.name })
					.from(project)
					.where(
						and(
							eq(project.userId, userId),
							inArray(project.id, [...projectIds, ...postupProjectIds])
						)
					)
			: [],
		placeIds.length
			? db
					.select({ id: place.id, name: place.name, neighborhood: place.address })
					.from(place)
					.where(inArray(place.id, placeIds))
			: []
	]);
	const draftNames = new Map(
		rows.filter((r) => r.action === 'create').map((r) => [r.id, String((r.payload as Raw).name ?? '')])
	);
	const tokenBy = new Map(tokens.map((t) => [t.agentSessionId, t]));
	const projectBy = new Map(projects.map((p) => [p.id, p.name]));
	const placeBy = new Map(places.map((p) => [p.id, p.name]));
	const view = (r: typeof projectChange.$inferSelect) => {
		const t = tokenBy.get(r.agentSessionId);
		const payload = r.payload as Raw;
		const last = (r.revisions ?? []).at(-1);
		return {
			id: r.id,
			action: r.action as DraftAction,
			status: r.status as DraftStatus,
			payload,
			createdAt: r.createdAt.toISOString(),
			updatedAt: (r.updatedAt ?? r.createdAt).toISOString(),
			editedBy: last?.by ?? null,
			ownerEdited: !!r.edits,
			revisions: r.revisions ?? [],
			agent: {
				label: t?.label ?? null,
				ref: r.agentSessionId.slice(0, 6),
				scope: t?.scope ?? null,
				autoPublish: t?.autoPublish ?? false
			},
			project: r.targetProjectId
				? {
						id: r.targetProjectId,
						name: projectBy.get(r.targetProjectId) ?? `#${r.targetProjectId}`
					}
				: null,
			place: payload.placeId
				? {
						id: Number(payload.placeId),
						name: placeBy.get(Number(payload.placeId)) ?? `#${payload.placeId}`
					}
				: null,
			projectDraft:
				r.projectDraftId && !r.targetProjectId
					? { id: r.projectDraftId, name: draftNames.get(r.projectDraftId) || `#${r.projectDraftId}` }
					: null,
			postupProject: payload.projectId
				? {
						id: Number(payload.projectId),
						name: projectBy.get(Number(payload.projectId)) ?? `#${payload.projectId}`
					}
				: null
		};
	};
	return view;
}

export type DraftView = Awaited<ReturnType<typeof ownerDrafts>>['pending'][number];

/** Places the owner has posted from, newest first, so an agent can pick a placeId for a postup draft. */
export async function ownerPlaces(userId: string) {
	const rows = await query<{ id: number; name: string; address: string; last: string | Date }>(sql`
		select pl.id, pl.name, pl.address, max(p.start_time) as last
		from post p join place pl on pl.id = p.place_id
		where p.user_id = ${userId}
		group by pl.id, pl.name, pl.address
		order by last desc
		limit 50`);
	return rows.map((r) => ({
		id: Number(r.id),
		name: r.name,
		address: r.address,
		lastPostupAt: new Date(r.last).toISOString()
	}));
}
