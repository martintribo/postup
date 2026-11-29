import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { getProjectAttach } from '$lib/projects/api';
import type { PageLoad } from './$types';

export const ssr = false;

export const load: PageLoad = async ({ fetch, params, parent }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) error(404, 'Project not found');
	try {
		const [session, form] = await Promise.all([parent(), getProjectAttach(id, fetch)]);
		return { title: 'Post up', ...form, signedIn: !!session.user };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
