import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getProjectPage } from '$lib/server/project-page';

export const GET: RequestHandler = async ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Project not found' }, { status: 404 });
	const page = await getProjectPage(id, locals.user?.id ?? null);
	if (!page) return json({ error: 'Project not found' }, { status: 404 });
	return json(page);
};
