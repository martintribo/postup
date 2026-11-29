import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getInbox } from '$lib/api/client';
import { flag } from '$lib/flags';

/** Client load so the Capacitor bundle can render Inbox from /api. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, parent }) => {
	if (!flag('chat')) error(404, 'Not found');
	const session = await parent();
	if (!session.user) return { title: 'Inbox', signedIn: false as const, chats: [] };
	try {
		const { chats } = await getInbox(fetch);
		return { title: 'Inbox', signedIn: true as const, chats };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
