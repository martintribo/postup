import { json } from '@sveltejs/kit';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import type { SessionPayload, SessionUser } from '$lib/contracts';
import { flag } from '$lib/flags';
import { availableProviders } from '$lib/server/oauth';
import { passwordAuthEnabled } from '$lib/server/password-auth';
import { uploadsOpen } from '$lib/server/uploads';
import { db } from '$lib/server/db';
import { notification } from '$lib/server/db/schema';

/** Shell bootstrap. Same facts the root layout used to load on the server. */
export const GET: RequestHandler = async (event) => {
	const row = event.locals.user;
	const user: SessionUser | null = row
		? { id: row.id, username: row.username, displayName: row.displayName, avatarUrl: row.avatarUrl }
		: null;
	let unreadInbox = 0;
	let draftsWaiting = 0;
	if (user) {
		try {
			const { pendingDraftCount } = await import('$lib/server/drafts');
			draftsWaiting = await pendingDraftCount(user.id);
		} catch {
			draftsWaiting = 0;
		}
		try {
			const [r] = await db
				.select({ n: sql<number>`count(*)::int` })
				.from(notification)
				.where(and(eq(notification.userId, user.id), isNull(notification.readAt)));
			unreadInbox = r?.n ?? 0;
		} catch {
			unreadInbox = 0;
		}
	}
	const body: SessionPayload = {
		user,
		unreadInbox,
		draftsWaiting,
		providers: flag('oauth') ? availableProviders(event.url.origin) : [],
		password: passwordAuthEnabled(),
		uploads: uploadsOpen()
	};
	return json(body);
};
