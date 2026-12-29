import type { RequestHandler } from './$types';
import { agentUpdate } from '$lib/server/agent-update';

/**
 * An update draft for a project that is still a draft: `[id]` is the new-project draft's id.
 * Same body as /projects/{id}/status. It stays pending until the owner approves the project and
 * then this update; rejecting or withdrawing the project withdraws it too.
 */
export const POST: RequestHandler = ({ locals, params, request }) =>
	agentUpdate(locals, params.id, request, 'projectDraft');
