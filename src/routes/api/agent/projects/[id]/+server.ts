import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { stageDraft } from '$lib/server/drafts';
import { agentDraftView, fail, jsonBody, needAgent, positiveId } from '$lib/server/agent-http';

/** Stage a change to an existing project (name, type, descriptions, active). The owner accepts it on /drafts. */
export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	if (agent.scope !== 'projects')
		return json({ error: 'Token does not have projects scope' }, { status: 403 });
	const id = positiveId(params.id);
	if (!id) return json({ error: 'Invalid project id' }, { status: 400 });
	const raw = await jsonBody(request);
	if (!raw) return json({ error: 'Body must be JSON' }, { status: 400 });
	const result = await stageDraft(agent, 'update', raw, id);
	if ('error' in result) return fail(result);
	return json(
		{
			draft: agentDraftView(result.draft),
			change: result.draft,
			status: 'pending',
			review: '/drafts'
		},
		{ status: 202 }
	);
};
