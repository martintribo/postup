import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { getProject } from '$lib/projects/api';
import type { PageLoad } from './$types';

/** The owner's project edit screen: name, one line, description and the cover picture. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, params, parent }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) error(404, 'Project not found');
	const session = await parent();
	try {
		const detail = await getProject(id, fetch);
		return { ...detail, signedIn: !!session.user, title: `Edit ${detail.project.name}` };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
