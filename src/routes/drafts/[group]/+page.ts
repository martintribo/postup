import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getDraftGroup } from '$lib/api/client';

/** Two-pane review of one project's drafts. Client load, owner only (the API checks the session). */
export const ssr = false;

export const load: PageLoad = async ({ fetch, params, parent }) => {
	const session = await parent();
	if (!session.user) return { title: 'Drafts', signedIn: false as const, group: null };
	try {
		const { group } = await getDraftGroup(params.group, fetch);
		return { title: `Review · ${group.name}`, signedIn: true as const, group };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
