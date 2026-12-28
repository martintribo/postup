import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { stageDraft } from '$lib/server/drafts';
import { agentDraftView, fail, jsonBody, needAgent } from '$lib/server/agent-http';

/**
 * Stage a past postup: { placeId, activity, startedAt, hours?, projectId? }. Past sessions only;
 * when the owner accepts it, it is published as an ended postup, never as a live one.
 */
export const POST: RequestHandler = async ({ locals, request }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	if (agent.scope !== 'projects')
		return json({ error: 'Token does not have projects scope' }, { status: 403 });
	const raw = await jsonBody(request);
	if (!raw) return json({ error: 'Body must be JSON' }, { status: 400 });
	const result = await stageDraft(agent, 'postup', raw);
	if ('error' in result) return fail(result);
	return json(
		{ draft: agentDraftView(result.draft), status: 'pending', review: '/drafts' },
		{ status: 202 }
	);
};
