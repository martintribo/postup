import { describe, expect, it, vi } from 'vitest';
import { classifySignInError, exchangeNativeSession, readNativeIdToken } from './native-signin';

describe('readNativeIdToken', () => {
	it('reads an Apple plugin response', () => {
		expect(
			readNativeIdToken('apple', {
				response: { identityToken: 'apple-token', givenName: 'Ada', familyName: 'Lovelace' }
			})
		).toEqual({ idToken: 'apple-token', name: 'Ada Lovelace' });
	});

	it('reads a Google plugin response and skips a blank name', () => {
		expect(
			readNativeIdToken('google', {
				name: '  ',
				authentication: { idToken: 'google-token' }
			})
		).toEqual({ idToken: 'google-token' });
	});

	it('returns null when the plugin payload has no token', () => {
		expect(readNativeIdToken('apple', { response: { user: 'x' } })).toBeNull();
		expect(readNativeIdToken('google', null)).toBeNull();
	});
});

describe('classifySignInError', () => {
	it('treats a closed sheet as cancelled and a missing native method as unavailable', () => {
		expect(
			classifySignInError({ code: 1001, message: 'The operation was cancelled.' }).reason
		).toBe('cancelled');
		expect(
			classifySignInError(new Error('"SignInWithApple.authorize()" is not implemented on android'))
				.reason
		).toBe('unavailable');
		expect(classifySignInError(new Error('network down'))).toEqual({
			ok: false,
			reason: 'error',
			message: 'network down'
		});
	});
});

describe('exchangeNativeSession', () => {
	it('posts the id token and returns the session expiry', async () => {
		const fetchImpl = vi.fn(
			async () =>
				new Response(JSON.stringify({ ok: true, expiresAt: '2026-12-01T00:00:00.000Z' }), {
					status: 200
				})
		);
		const result = await exchangeNativeSession(
			'google',
			{ idToken: 'tok', name: 'Ada' },
			fetchImpl
		);
		expect(result).toEqual({ ok: true, expiresAt: '2026-12-01T00:00:00.000Z' });
		expect(fetchImpl).toHaveBeenCalledWith('/api/auth/native', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			credentials: 'include',
			body: JSON.stringify({ provider: 'google', idToken: 'tok', name: 'Ada' })
		});
	});

	it('returns the server error without throwing', async () => {
		const fetchImpl = vi.fn(
			async () =>
				new Response(JSON.stringify({ error: 'google native sign-in is not configured' }), {
					status: 401
				})
		);
		await expect(exchangeNativeSession('google', { idToken: 'tok' }, fetchImpl)).resolves.toEqual({
			ok: false,
			reason: 'error',
			message: 'google native sign-in is not configured'
		});
	});
});
