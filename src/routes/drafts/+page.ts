import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getDraftGroups, getDrafts, listAgentTokens } from '$lib/api/client';

/** Client load, like Inbox, so the native shell can render it from /api. Owner only: the API returns just your own drafts. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, parent }) => {
	const session = await parent();
	if (!session.user)
		return {
			title: 'Drafts',
			noTabs: false,
			signedIn: false as const,
			groups: [],
			published: [],
			tokens: []
		};
	try {
		const [{ groups }, drafts, { tokens }] = await Promise.all([
			getDraftGroups(fetch),
			getDrafts(fetch),
			listAgentTokens(fetch)
		]);
		return {
			title: 'Drafts',
			signedIn: true as const,
			groups,
			published: drafts.published,
			tokens: tokens.filter((t) => !t.revokedAt)
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
