import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { acceptDraft, ownerSaveDraft, rejectDraft, reopenDraft, unpublishDraft } from '$lib/server/drafts';

/**
 * Owner review: { action: 'accept', edits? } | { action: 'save', edits } | { action: 'reject' } |
 * { action: 'unpublish' } | { action: 'reopen' } (undo a reject). Only a signed-in owner reaches this; an agent token is never a session,
 * so no agent can approve its own draft.
 */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Invalid draft id' }, { status: 400 });
	const body = (await request.json().catch(() => null)) as {
		action?: unknown;
		edits?: unknown;
	} | null;
	const edits =
		body?.edits && typeof body.edits === 'object' && !Array.isArray(body.edits)
			? (body.edits as Record<string, unknown>)
			: null;
	const action = body?.action;
	const result =
		action === 'accept'
			? await acceptDraft(locals.user.id, id, edits)
			: action === 'save'
				? await ownerSaveDraft(locals.user.id, id, edits ?? {})
				: action === 'reject'
					? await rejectDraft(locals.user.id, id)
					: action === 'unpublish'
						? await unpublishDraft(locals.user.id, id)
						: action === 'reopen'
							? await reopenDraft(locals.user.id, id)
							: { error: "action must be 'accept', 'save', 'reject', 'unpublish' or 'reopen'", status: 400 };
	if ('error' in result)
		return json(
			'code' in result && result.code ? { error: result.error, code: result.code } : { error: result.error },
			{ status: result.status }
		);
	return json(result);
};
