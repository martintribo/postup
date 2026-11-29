import { json } from '@sveltejs/kit';
import type { InboxChat } from '$lib/contracts';
import { flag } from '$lib/flags';
import { inbox } from '$lib/server/chat';
import type { RequestHandler } from './$types';

/** Chat list for the Inbox screen. Signed out is 401; the page keeps the sign-in sheet. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!flag('chat')) return json({ error: 'Not found' }, { status: 404 });
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const rows = await inbox(locals.user.id);
	const chats: InboxChat[] = rows.map(({ sort: _sort, ...chat }) => chat);
	return json({ chats });
};
