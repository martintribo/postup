import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import type { MePayload, NotifyPrefs } from '$lib/contracts';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import * as auth from '$lib/server/auth';
import { deleteAccount, updateSettings } from '$lib/server/profile';
import { NOTIFY_DEFAULTS, prefsOf } from '$lib/server/notify';

const PREF_KEYS = Object.keys(NOTIFY_DEFAULTS) as (keyof typeof NOTIFY_DEFAULTS)[];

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

/** Name, bio, and notification toggles. Callers send only the fields they change. */
export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const body = (await request.json().catch(() => ({}))) as {
		displayName?: unknown;
		bio?: unknown;
		notifyPrefs?: NotifyPrefs;
	};
	const displayName = typeof body.displayName === 'string' ? body.displayName : undefined;
	const bio = typeof body.bio === 'string' ? body.bio : undefined;
	try {
		if (displayName !== undefined || bio !== undefined) {
			await updateSettings(locals.user.id, { displayName, bio });
		}
		if (body.notifyPrefs && typeof body.notifyPrefs === 'object') {
			const merged = prefsOf(body.notifyPrefs);
			const notifyPrefs = Object.fromEntries(PREF_KEYS.map((k) => [k, !!merged[k]])) as NotifyPrefs;
			await db.update(user).set({ notifyPrefs }).where(eq(user.id, locals.user.id));
		}
	} catch (e) {
		return json({ error: e instanceof Error ? e.message : 'Could not save' }, { status: 400 });
	}
	const saved = await loadMe(locals.user.id);
	if (!saved) return json({ error: 'Sign in required' }, { status: 401 });
	return json(saved);
};

/** Delete the account and clear the session cookie. */
export const DELETE: RequestHandler = async (event) => {
	if (!event.locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	await deleteAccount(event.locals.user.id);
	auth.deleteSessionTokenCookie(event);
	return json({ ok: true });
};
