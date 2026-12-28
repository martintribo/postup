import type { RequestHandler } from './$types';
import { agentUpdate } from '$lib/server/agent-update';

/** Older name for the same thing as /status: { pitch, notes?, title? }. A draft unless the token publishes without review. */
export const POST: RequestHandler = ({ locals, params, request }) =>
	agentUpdate(locals, params.id, request);
