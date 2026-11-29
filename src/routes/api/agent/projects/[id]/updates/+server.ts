import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { postLiveUpdate } from '$lib/server/agent-live';

/** Live project update. Goes on the Projects screens immediately. Does not stage a project_change. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.agent) {
		return json({ error: 'Invalid or missing agent token' }, { status: 401 });
	}
	if (locals.agent.scope !== 'projects' && locals.agent.scope !== 'status') {
		return json({ error: 'Token does not have projects or status scope' }, { status: 403 });
	}

	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) {
		return json({ error: 'Invalid project id' }, { status: 400 });
	}

	const ctype = request.headers.get('content-type') ?? '';
	let pitchRaw: unknown;
	let notes = '';
	let title = '';
	let image: FormDataEntryValue | null = null;
	if (ctype.includes('multipart/form-data')) {
		const form = await request.formData();
		pitchRaw = form.get('pitch');
		notes = String(form.get('notes') ?? form.get('body') ?? '');
		title = String(form.get('title') ?? '');
		image = form.get('image');
	} else {
		const body = await request.json().catch(() => null);
		if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
		const rec = body as { pitch?: unknown; notes?: unknown; body?: unknown; title?: unknown };
		pitchRaw = rec.pitch;
		notes = typeof rec.notes === 'string' ? rec.notes : typeof rec.body === 'string' ? rec.body : '';
		title = typeof rec.title === 'string' ? rec.title : '';
	}

	const result = await postLiveUpdate({
		userId: locals.agent.userId,
		projectId: id,
		pitchRaw,
		notes,
		title,
		image
	});
	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json(result, { status: 201 });
};
