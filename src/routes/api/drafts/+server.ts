import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ownerDrafts } from '$lib/server/drafts';

/** The signed-in owner's drafts: pending ones to review, and recent auto-published updates. Nobody else's. */
export const GET: RequestHandler = async ({ locals, setHeaders }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	setHeaders({ 'cache-control': 'private, no-store' });
	return json(await ownerDrafts(locals.user.id));
};
