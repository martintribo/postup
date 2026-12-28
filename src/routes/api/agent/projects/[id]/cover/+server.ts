import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { setLiveCover } from '$lib/server/agent-live';

/** Replace the project cover. The image is stored under static/uploads/projects and written into the description markdown. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.agent) {
		return json({ error: 'Invalid or missing agent token' }, { status: 401 });
	}
	if (locals.agent.scope !== 'projects') {
		return json({ error: 'Token does not have projects scope' }, { status: 403 });
	}
	// A cover is public the moment it's set, so it needs "publish without review" on the token.
	if (!locals.agent.autoPublish) {
		return json(
			{
				error:
					'Setting a cover publishes it. Ask the owner to add it, or to turn on publish without review for this token.'
			},
			{ status: 403 }
		);
	}

	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) {
		return json({ error: 'Invalid project id' }, { status: 400 });
	}

	const ctype = request.headers.get('content-type') ?? '';
	if (!ctype.includes('multipart/form-data')) {
		return json({ error: 'Send multipart form data with a cover file' }, { status: 400 });
	}
	const form = await request.formData();
	const file = form.get('cover') ?? form.get('file') ?? form.get('image');
	const result = await setLiveCover(locals.agent.userId, id, file);
	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json(result, { status: 200 });
};
