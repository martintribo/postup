import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { getProject } from '$lib/projects/api';
import type { PageLoad } from './$types';

export const ssr = false;

export const load: PageLoad = async ({ fetch, params }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) error(404, 'Project not found');
	try {
		const detail = await getProject(id, fetch);
		return {
			title: `Update · ${detail.project.name}`,
			project: { id: detail.project.id, name: detail.project.name },
			signedIn: detail.signedIn,
			isOwner: detail.isOwner
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
