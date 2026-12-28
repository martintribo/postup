import { json } from '@sveltejs/kit';
import { isAdmin } from '$lib/server/safety';
import type { RequestHandler } from './$types';

/** The operator's activity dashboard. 404 for anyone who is not in ADMIN_USERNAMES, same as /api/reports. */
export const GET: RequestHandler = async ({ locals, setHeaders }) => {
	if (!(await isAdmin(locals.user?.id))) return json({ error: 'Not found' }, { status: 404 });
	setHeaders({ 'cache-control': 'private, no-store' });
	const { adminActivity } = await import('$lib/server/admin-activity');
	return json(await adminActivity());
};
