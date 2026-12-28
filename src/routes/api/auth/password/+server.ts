import { json } from '@sveltejs/kit';
import { hash, verify } from '@node-rs/argon2';
import { encodeBase32LowerCase } from '@oslojs/encoding';
import { eq } from 'drizzle-orm';
import * as auth from '$lib/server/auth';
import { db } from '$lib/server/db';
import * as table from '$lib/server/db/schema';
import { passwordAuthEnabled } from '$lib/server/password-auth';
import { rateLimit, rateLimitSubject, tooMany } from '$lib/server/rate-limit';
import { alertActivity } from '$lib/server/alerts';
import type { RequestHandler } from './$types';

const ARGON2_OPTIONS = { memoryCost: 19456, timeCost: 2, outputLen: 32, parallelism: 1 } as const;
/** Verified on a miss so a missing account takes about as long as a wrong password. Not a real login. */
const DUMMY_HASH = '$argon2id$v=19$m=19456,t=2,p=1$mJloSZ46GcbpkXHj9qOo0g$BvMmO01Xx1/b16vIQ94vUkAsabtLo+sGPazmymxVPbI';

/** Username and password sign-in for the static shell. Sets the auth-session cookie. Off in production unless PUBLIC_FF_PASSWORD=1. */
export const POST: RequestHandler = async (event) => {
	if (!passwordAuthEnabled()) return json({ error: 'Not found' }, { status: 404 });
	const ip = await rateLimit(event, 'auth.password');
	if (!ip.ok) return tooMany(ip.retryAfterSec);
	const body = (await event.request.json().catch(() => ({}))) as { username?: unknown; password?: unknown; mode?: unknown };
	const username = body.username;
	const password = body.password;
	const mode = body.mode === 'register' ? 'register' : body.mode === 'login' ? 'login' : '';
	if (!mode) return json({ error: 'mode must be login or register' }, { status: 400 });
	if (!validateUsername(username)) {
		return json({ error: 'Invalid username (3-31 characters, letters, numbers, _ and - only)' }, { status: 400 });
	}
	if (!validatePassword(password)) {
		return json(
			{ error: mode === 'login' ? 'Invalid password (6-255 characters)' : 'Password must be at least 6 characters' },
			{ status: 400 }
		);
	}
	const byName = await rateLimitSubject('auth.password.user', username);
	if (!byName.ok) return tooMany(byName.retryAfterSec);

	if (mode === 'login') {
		const existing = (await db.select().from(table.user).where(eq(table.user.username, username))).at(0);
		if (!existing || !existing.passwordHash || existing.deletedAt) {
			await verify(DUMMY_HASH, password, ARGON2_OPTIONS);
			return json({ error: 'Incorrect username or password' }, { status: 400 });
		}
		const valid = await verify(existing.passwordHash, password, ARGON2_OPTIONS);
		if (!valid) return json({ error: 'Incorrect username or password' }, { status: 400 });
		await startSession(event, existing.id);
		return json({ ok: true });
	}

	const userId = encodeBase32LowerCase(crypto.getRandomValues(new Uint8Array(15)));
	const passwordHash = await hash(password, ARGON2_OPTIONS);
	try {
		await db.insert(table.user).values({ id: userId, username, passwordHash });
		alertActivity('signup', { userId, username, path: `/u/${encodeURIComponent(username)}` });
		await startSession(event, userId);
	} catch (e: unknown) {
		if (e instanceof Error && e.message.includes('unique')) return json({ error: 'Username is already taken' }, { status: 400 });
		return json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
	}
	return json({ ok: true });
};

async function startSession(event: Parameters<RequestHandler>[0], userId: string) {
	const token = auth.generateSessionToken();
	const session = await auth.createSession(token, userId);
	auth.setSessionTokenCookie(event, token, session.expiresAt);
}

function validateUsername(username: unknown): username is string {
	return typeof username === 'string' && username.length >= 3 && username.length <= 31 && /^[a-z0-9_-]+$/.test(username);
}

function validatePassword(password: unknown): password is string {
	return typeof password === 'string' && password.length >= 6 && password.length <= 255;
}
