import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { draftGroup } from '$lib/server/draft-groups';

/** One group for the two-pane review at /drafts/[group]. Signed-in owner only. */
export const GET: RequestHandler = async ({ locals, params, setHeaders }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	if (!/^(d\d+|p\d+|postups|x\d+)$/.test(params.key))
		return json({ error: 'Not found' }, { status: 404 });
	setHeaders({ 'cache-control': 'no-store' });
	const group = await draftGroup(locals.user.id, params.key);
	if (!group) return json({ error: 'Nothing to review here' }, { status: 404 });
	return json({ group });
};
