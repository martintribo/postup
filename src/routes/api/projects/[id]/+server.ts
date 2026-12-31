import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getProjectPage } from '$lib/server/project-page';
import { editOwnProject } from '$lib/server/project-edit';

export const GET: RequestHandler = async ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Project not found' }, { status: 404 });
	const page = await getProjectPage(id, locals.user?.id ?? null);
	if (!page) return json({ error: 'Project not found' }, { status: 404 });
	return json(page);
};

/** Owner edit: { name?, shortDescription?, description?, active?, cover?: { url, alt } | null }. */
export const PATCH: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in to edit your project' }, { status: 401 });
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Project not found' }, { status: 404 });
	const raw = await request.json().catch(() => null);
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({ error: 'Send a JSON object' }, { status: 400 });
	const r = await editOwnProject(locals.user.id, id, raw as Record<string, unknown>);
	if ('error' in r) return json({ error: r.error }, { status: r.status });
	return json({ project: { id: r.project.id, name: r.project.name, cover: r.project.coverMedia } });
};
