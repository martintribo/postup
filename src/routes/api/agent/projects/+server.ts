import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { project, projectChange, projectStatus } from '$lib/server/db/schema';
import { and, desc, eq, inArray, max } from 'drizzle-orm';
import { stageDraft } from '$lib/server/drafts';
import { agentDraftView, fail, jsonBody, needAgent } from '$lib/server/agent-http';

export const GET: RequestHandler = async ({ locals }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	// Both scopes need to read the project list (status agents use lastStatusAt to choose dates).
	const [projects, pendingChanges] = await Promise.all([
		db
			.select()
			.from(project)
			.where(eq(project.userId, agent.userId))
			.orderBy(desc(project.createdAt)),
		db
			.select()
			.from(projectChange)
			.where(
				and(
					eq(projectChange.agentSessionId, agent.agentSessionId),
					eq(projectChange.status, 'pending')
				)
			)
			.orderBy(desc(projectChange.createdAt))
	]);

	const projectIds = projects.map((p) => p.id);
	const lastStatusByProject = new Map<number, string>();
	if (projectIds.length > 0) {
		const rows = await db
			.select({ projectId: projectStatus.projectId, lastStatusAt: max(projectStatus.occurredAt) })
			.from(projectStatus)
			.where(inArray(projectStatus.projectId, projectIds))
			.groupBy(projectStatus.projectId);
		for (const row of rows) {
			if (row.lastStatusAt)
				lastStatusByProject.set(
					row.projectId,
					new Date(row.lastStatusAt as unknown as string).toISOString()
				);
		}
	}

	return json({
		projects: projects.map((p) => ({ ...p, lastStatusAt: lastStatusByProject.get(p.id) ?? null })),
		pendingChanges,
		autoPublish: agent.autoPublish
	});
};

/**
 * Stage a new project draft. It goes live only when the owner accepts it on /drafts.
 * `live=1` (query or body) is ignored now: every project starts as a draft.
 */
export const POST: RequestHandler = async ({ locals, request }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	if (agent.scope !== 'projects')
		return json({ error: 'Token does not have projects scope' }, { status: 403 });

	let raw: Record<string, unknown> | null;
	let note: string | undefined;
	if ((request.headers.get('content-type') ?? '').includes('multipart/form-data')) {
		const form = await request.formData();
		raw = {
			name: String(form.get('name') ?? ''),
			type: form.get('type') ? String(form.get('type')) : undefined,
			shortDescription: String(form.get('shortDescription') ?? form.get('short') ?? ''),
			description: String(form.get('description') ?? '')
		};
		if (form.get('cover') || form.get('image'))
			note = 'Covers are not part of drafts; the owner adds one after accepting.';
	} else {
		raw = await jsonBody(request);
		if (!raw) return json({ error: 'Body must be JSON' }, { status: 400 });
	}
	const result = await stageDraft(agent, 'create', raw);
	if ('error' in result) return fail(result);
	return json(
		{
			draft: agentDraftView(result.draft),
			change: result.draft,
			status: 'pending',
			review: '/drafts',
			...(note ? { note } : {})
		},
		{ status: 202 }
	);
};
