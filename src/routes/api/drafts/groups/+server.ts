import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { draftGroups } from '$lib/server/draft-groups';

/** The owner's drafts grouped by project, for /drafts. Signed-in owner only. */
export const GET: RequestHandler = async ({ locals, setHeaders }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	setHeaders({ 'cache-control': 'no-store' });
	return json({ groups: await draftGroups(locals.user.id) });
};
