import { json } from '@sveltejs/kit';
import { managePostup, ManageError, type ManageAction } from '$lib/server/postup-manage';
import { loadPostupPage, PostupPageError } from '$lib/server/postup-page';
import type { RequestHandler } from './$types';

/** Postup page for the static SPA. Same redaction as the page load. `?view=1` peeks without the tab bar. */
export const GET: RequestHandler = async (event) => {
	try {
		return json(await loadPostupPage(event));
	} catch (e) {
		if (e instanceof PostupPageError) return json({ error: e.message }, { status: e.status });
		throw e;
	}
};

/** Host edits or ends a postup. Unchanged for the post page and the live e2e. */
export const PATCH: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const { requireSso } = await import('$lib/server/sso');
	const denied = await requireSso(locals.user.id);
	if (denied) return denied;
	const body = (await request.json().catch(() => null)) as ManageAction | null;
	if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
	try {
		return json({ postup: await managePostup(Number(params.id), locals.user.id, body) });
	} catch (e) {
		if (e instanceof ManageError) return json({ error: e.message }, { status: e.status });
		throw e;
	}
};
