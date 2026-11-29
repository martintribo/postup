import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getChat } from '$lib/api/client';
import { flag } from '$lib/flags';

/** Client load. Signed out keeps the screen and opens the sign-in sheet. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, params, parent }) => {
	if (!flag('chat')) error(404, 'Not found');
	const postId = Number(params.id);
	if (!Number.isInteger(postId) || postId <= 0) error(404, 'Postup not found');
	const session = await parent();
	if (!session.user) return { title: 'Chat', signedIn: false as const, postId, noTabs: true };
	try {
		const thread = await getChat(postId, fetch);
		return { title: 'Chat', signedIn: true as const, postId, ...thread, me: session.user.id, noTabs: true };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
