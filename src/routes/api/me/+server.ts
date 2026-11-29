import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import type { MePayload } from '$lib/contracts';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { updateSettings } from '$lib/server/profile';

async function loadMe(userId: string): Promise<MePayload | null> {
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
		.where(eq(user.id, userId));
	return row ?? null;
}

/** Signed-in profile. 401 when there is no session cookie. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const body = await loadMe(locals.user.id);
	if (!body) return json({ error: 'Sign in required' }, { status: 401 });
	return json(body);
};

/** Edit profile from the Me screen. Name is 1–50 characters. Bio is trimmed to 300. */
export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const body = (await request.json().catch(() => ({}))) as { displayName?: unknown; bio?: unknown };
	const displayName = typeof body.displayName === 'string' ? body.displayName : undefined;
	const bio = typeof body.bio === 'string' ? body.bio : undefined;
	try {
		await updateSettings(locals.user.id, { displayName, bio });
	} catch (e) {
		return json({ error: e instanceof Error ? e.message : 'Could not save' }, { status: 400 });
	}
	const saved = await loadMe(locals.user.id);
	if (!saved) return json({ error: 'Sign in required' }, { status: 401 });
	return json(saved);
};
