import { json } from '@sveltejs/kit';
import { rateLimit, tooMany } from '$lib/server/rate-limit';
import { countView } from '$lib/server/views';
import { isBot, viewPath } from '$lib/server/views-rules';
import type { RequestHandler } from './$types';

/**
 * Beacon for client-side navigations, which never reach the server as a page load
 * (+layout.svelte). Body: { path }. Same filters as server-side counting; nothing about the
 * visitor is stored. 204 whether or not it counted, so the beacon can't probe the rules.
 */
export const POST: RequestHandler = async (event) => {
	const ua = event.request.headers.get('user-agent');
	if (isBot(ua)) return new Response(null, { status: 204 });
	const body = (await event.request.json().catch(() => null)) as { path?: unknown } | null;
	const path = typeof body?.path === 'string' ? body.path : '';
	if (!viewPath(path)) return new Response(null, { status: 204 });
	const gate = await rateLimit(event, 'views.beacon');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	countView(path, ua);
	return new Response(null, { status: 204 });
};

export const GET: RequestHandler = () => json({ error: 'Method not allowed' }, { status: 405 });
