import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import type { MePayload } from '$lib/contracts';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';

/** Signed-in profile. 401 when there is no session cookie. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const [row] = await db
		.select({
			id: user.id,
			username: user.username,
			displayName: user.displayName,
			avatarUrl: user.avatarUrl,
			bio: user.bio,
			email: user.email,
			notifyPrefs: user.notifyPrefs
		})
		.from(user)
		.where(eq(user.id, locals.user.id));
	if (!row) return json({ error: 'Sign in required' }, { status: 401 });
	const body: MePayload = row;
	return json(body);
};
