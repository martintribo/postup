import type { RequestHandler } from './$types';
import { agentUpdate } from '$lib/server/agent-update';

/** Project update draft: { body, media?, article?, title?, pitch?, occurredAt? }. See agentUpdate. */
export const POST: RequestHandler = ({ locals, params, request }) =>
	agentUpdate(locals, params.id, request);
