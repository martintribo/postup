import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createUpload } from '$lib/server/media';
import { fail, jsonBody, needAgent } from '$lib/server/agent-http';

/**
 * An agent starts a media upload for an update draft. Body: { filename, contentType, size }.
 * PUT the file to `upload.url` with `upload.headers`, then send `media: [{ url, alt }]` with the
 * update draft. Read-only grants can't upload.
 */
export const POST: RequestHandler = async ({ locals, request, url }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	if (agent.scope === 'read')
		return fail({ error: 'A read-only grant cannot upload media', status: 403 });
	const body = await jsonBody(request);
	if (!body) return fail({ error: 'Body must be JSON', status: 400 });
	const ticket = await createUpload(agent.userId, body, url.origin);
	if ('error' in ticket) return fail(ticket);
	return json(ticket, { status: 201, headers: { 'cache-control': 'no-store' } });
};
