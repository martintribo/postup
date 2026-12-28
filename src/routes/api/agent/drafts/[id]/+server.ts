import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { projectChange } from '$lib/server/db/schema';
import { agentEditDraft, withdrawDraft } from '$lib/server/drafts';
import { agentDraftView, fail, jsonBody, needAgent, positiveId } from '$lib/server/agent-http';

/** One of this token's drafts. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	const id = positiveId(params.id);
	if (!id) return json({ error: 'Invalid draft id' }, { status: 400 });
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
	if (!row) return json({ error: 'Draft not found' }, { status: 404 });
	return json({ draft: agentDraftView(row) });
};

/** Change fields of a pending draft. 409 once the owner has edited it, or after it is reviewed. */
export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	const id = positiveId(params.id);
	if (!id) return json({ error: 'Invalid draft id' }, { status: 400 });
	const raw = await jsonBody(request);
	if (!raw) return json({ error: 'Body must be JSON' }, { status: 400 });
	const result = await agentEditDraft(agent, id, raw);
	if ('error' in result) return fail(result);
	return json({ draft: agentDraftView(result.draft) });
};

/** Withdraw a pending draft. */
export const DELETE: RequestHandler = async ({ locals, params }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	const id = positiveId(params.id);
	if (!id) return json({ error: 'Invalid draft id' }, { status: 400 });
	const result = await withdrawDraft(agent, id);
	if ('error' in result) return fail(result);
	return json({ draft: agentDraftView(result.draft) });
};
