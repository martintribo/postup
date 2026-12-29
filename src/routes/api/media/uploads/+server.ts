import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createUpload } from '$lib/server/media';

/**
 * Start a direct upload for update media. Body: { filename, contentType, size }. Answers a
 * MediaUploadTicket: PUT the bytes to `upload.url` with `upload.headers`, then put `url` in the
 * update's `media`. The file is checked when the update uses it.
 */
export const POST: RequestHandler = async ({ locals, request, url }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object')
		return json({ error: 'Body must be JSON' }, { status: 400 });
	const ticket = await createUpload(locals.user.id, body as Record<string, unknown>, url.origin);
	if ('error' in ticket) return json({ error: ticket.error }, { status: ticket.status });
	return json(ticket, { status: 201, headers: { 'cache-control': 'no-store' } });
};
