import { json } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';
import type { RequestHandler } from './$types';

/** End the session and clear the auth-session cookie. */
export const POST: RequestHandler = async (event) => {
	if (event.locals.session) await auth.invalidateSession(event.locals.session.id);
	auth.deleteSessionTokenCookie(event);
	return json({ ok: true });
};
