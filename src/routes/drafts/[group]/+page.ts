import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getDraftGroup } from '$lib/api/client';

/** Two-pane review of one project's drafts. Client load, owner only (the API checks the session). */
export const ssr = false;

export const load: PageLoad = async ({ fetch, params, parent }) => {
	const session = await parent();
	if (!session.user) return { title: 'Drafts', signedIn: false as const, group: null, noTabs: true };
	try {
		const { group } = await getDraftGroup(params.group, fetch);
		// No phone tab bar here: the review's own action bar sits at the bottom instead.
		return { title: `Review · ${group.name}`, signedIn: true as const, group, noTabs: true };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
