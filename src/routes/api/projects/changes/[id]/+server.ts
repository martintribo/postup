import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { acceptDraft, rejectDraft } from '$lib/server/drafts';

/** The older review route used by /projects/agent: { action: 'accept' | 'reject', edits? }. Same rules as /api/drafts/:id. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) return json({ error: 'Must be logged in' }, { status: 401 });
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Invalid change id' }, { status: 400 });
	const body = (await request.json().catch(() => null)) as { action?: unknown; edits?: unknown } | null;
	const action = body?.action;
	if (action !== 'accept' && action !== 'reject') return json({ error: "Body must be { action: 'accept' | 'reject' }" }, { status: 400 });
	const edits = body?.edits && typeof body.edits === 'object' ? (body.edits as Record<string, unknown>) : null;
	const result = action === 'accept' ? await acceptDraft(locals.user.id, id, edits) : await rejectDraft(locals.user.id, id);
	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json(result);
};
