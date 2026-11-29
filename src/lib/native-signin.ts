/**
 * Pure helpers for native Apple / Google sign-in.
 * The Capacitor lookup lives in native.ts so these stay easy to test.
 */

export type NativeProvider = 'apple' | 'google';

export type NativeSignInResult =
	| { ok: true; expiresAt: string }
	| { ok: false; reason: 'web' | 'unavailable' | 'cancelled' | 'error'; message?: string };

const CANCEL_CODES = new Set([
	'1001',
	'12501',
	'USER_CANCELLED',
	'ERR_CANCELED',
	'ERR_CANCELLED',
	'CANCELED',
	'CANCELLED'
]);

function isRecord(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object';
}

function stringField(record: Record<string, unknown>, key: string): string | undefined {
	const value = record[key];
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function joinName(name?: string, given?: string, family?: string): string | undefined {
	if (name) return name;
	const parts = [given, family].filter((part): part is string => !!part);
	return parts.length ? parts.join(' ') : undefined;
}

export function readNativeIdToken(
	provider: NativeProvider,
	payload: unknown
): { idToken: string; name?: string } | null {
	if (!isRecord(payload)) return null;
	if (provider === 'apple') {
		const response = isRecord(payload.response) ? payload.response : payload;
		const idToken = stringField(response, 'identityToken') ?? stringField(response, 'idToken');
		if (!idToken) return null;
		const name = joinName(
			stringField(response, 'name'),
			stringField(response, 'givenName'),
			stringField(response, 'familyName')
		);
		return name ? { idToken, name } : { idToken };
	}
	const auth = isRecord(payload.authentication) ? payload.authentication : payload;
	const idToken = stringField(auth, 'idToken') ?? stringField(auth, 'identityToken');
	if (!idToken) return null;
	const name = joinName(
		stringField(payload, 'name') ?? stringField(auth, 'name'),
		stringField(payload, 'givenName'),
		stringField(payload, 'familyName')
	);
	return name ? { idToken, name } : { idToken };
}

function errorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	if (typeof error === 'string') return error;
	if (isRecord(error) && typeof error.message === 'string') return error.message;
	return '';
}

function errorCode(error: unknown): string {
	if (!isRecord(error)) return '';
	const code = error.code ?? error.error;
	if (typeof code === 'string' || typeof code === 'number') return String(code);
	return '';
}

/** Map a plugin rejection to a result the login screen can branch on. */
export function classifySignInError(error: unknown): {
	ok: false;
	reason: 'cancelled' | 'unavailable' | 'error';
	message?: string;
} {
	const message = errorMessage(error);
	const code = errorCode(error);
	if (code.toUpperCase() === 'UNIMPLEMENTED' || /not implemented/i.test(message)) {
		return message
			? { ok: false, reason: 'unavailable', message }
			: { ok: false, reason: 'unavailable' };
	}
	const normalized = code.toUpperCase();
	const cancelled =
		CANCEL_CODES.has(code) || CANCEL_CODES.has(normalized) || /\bcancell?ed\b/i.test(message);
	if (cancelled)
		return message
			? { ok: false, reason: 'cancelled', message }
			: { ok: false, reason: 'cancelled' };
	return { ok: false, reason: 'error', message: message || 'Sign-in failed.' };
}

/** POST /api/auth/native and read the cookie session response. Does not touch Capacitor. */
export async function exchangeNativeSession(
	provider: NativeProvider,
	creds: { idToken: string; name?: string },
	fetchImpl: typeof fetch = fetch
): Promise<NativeSignInResult> {
	let response: Response;
	try {
		response = await fetchImpl('/api/auth/native', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			credentials: 'include',
			body: JSON.stringify({
				provider,
				idToken: creds.idToken,
				...(creds.name ? { name: creds.name } : {})
			})
		});
	} catch (error) {
		return classifySignInError(
			error instanceof Error ? error : new Error('Sign-in request failed.')
		);
	}
	let body: unknown = null;
	try {
		body = await response.json();
	} catch {
		body = null;
	}
	if (response.ok && isRecord(body) && body.ok === true && typeof body.expiresAt === 'string') {
		return { ok: true, expiresAt: body.expiresAt };
	}
	const message =
		isRecord(body) && typeof body.error === 'string'
			? body.error
			: `Sign-in failed (${response.status}).`;
	return { ok: false, reason: 'error', message };
}
