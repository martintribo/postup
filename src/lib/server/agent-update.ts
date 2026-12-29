import { json } from '@sveltejs/kit';
import { stageDraft } from './drafts';
import { agentDraftView, fail, needAgent, positiveId } from './agent-http';

/**
 * A project update from an agent, for /status and /updates. A draft by default (202). With
 * "publish without review" on the token it goes live at once (201) and is listed on the owner's
 * /drafts as published, with an undo.
 */
export async function agentUpdate(
	locals: App.Locals,
	rawId: string | undefined,
	request: Request,
	target: 'project' | 'projectDraft' = 'project'
): Promise<Response> {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	const id = positiveId(rawId);
	if (!id) return json({ error: target === 'project' ? 'Invalid project id' : 'Invalid draft id' }, { status: 400 });

	let raw: Record<string, unknown>;
	let note: string | undefined;
	if ((request.headers.get('content-type') ?? '').includes('multipart/form-data')) {
		const form = await request.formData();
		raw = {};
		for (const k of ['pitch', 'title', 'notes', 'body', 'article', 'occurredAt'])
			if (form.get(k) != null) raw[k] = String(form.get(k));
		if (form.get('image'))
			note = 'Images are not part of drafts; the owner adds one after accepting.';
	} else {
		const body = await request.json().catch(() => null);
		if (!body || typeof body !== 'object')
			return json({ error: 'Body must be JSON' }, { status: 400 });
		raw = body as Record<string, unknown>;
	}
	// /updates took { pitch, notes }; a draft needs body text, so a pitch alone becomes the body.
	if (raw.body === undefined)
		raw.body = typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes : raw.pitch;

	const result =
		target === 'project'
			? await stageDraft(agent, 'status_update', raw, id)
			: await stageDraft(agent, 'status_update', raw, null, id);
	if ('error' in result) return fail(result);
	const extra = note ? { note } : {};
	if (result.published) {
		return json(
			{
				draft: agentDraftView(result.draft),
				status: 'published',
				projectStatusId: result.published.projectStatusId,
				...extra
			},
			{ status: 201 }
		);
	}
	return json(
		{
			draft: agentDraftView(result.draft),
			change: result.draft,
			status: 'pending',
			review: '/drafts',
			...extra
		},
		{ status: 202 }
	);
}
