import { json } from '@sveltejs/kit';
import { isAdmin, resolveReport } from '$lib/server/safety';
import type { RequestHandler } from './$types';

/** Hide or dismiss one report. 404 for anyone who is not an admin. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!(await isAdmin(locals.user?.id))) return json({ error: 'Not found' }, { status: 404 });
	const body = (await request.json().catch(() => ({}))) as { action?: unknown };
	if (body.action !== 'hide' && body.action !== 'dismiss') return json({ error: 'Bad action' }, { status: 400 });
	try {
		await resolveReport(Number(params.id), body.action);
	} catch (e) {
		return json({ error: (e as Error).message }, { status: 400 });
	}
	return json({ ok: true });
};
