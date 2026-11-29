import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getProjectBoard } from '$lib/server/project-page';

/** Projects plus pending agent changes. Signed-out callers get an empty change list. */
export const GET: RequestHandler = async ({ locals }) => {
	return json(await getProjectBoard(locals.user?.id ?? null));
};
