import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getDrafts, listAgentTokens } from '$lib/api/client';

/** Client load, like Inbox, so the native shell can render it from /api. Owner only: the API returns just your own drafts. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, parent }) => {
	const session = await parent();
	if (!session.user)
		return {
			title: 'Drafts',
			noTabs: false,
			signedIn: false as const,
			pending: [],
			published: [],
			tokens: []
		};
	try {
		const [drafts, { tokens }] = await Promise.all([getDrafts(fetch), listAgentTokens(fetch)]);
		return {
			title: 'Drafts',
			signedIn: true as const,
			...drafts,
			tokens: tokens.filter((t) => !t.revokedAt)
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
