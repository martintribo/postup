import { describe, expect, it } from 'vitest';
import { crossSiteForm } from './csrf';

const url = new URL('https://postup.now/oauth/token');
const req = (
	path: string,
	init: { method?: string; type?: string; origin?: string; auth?: string } = {}
) => {
	const headers: Record<string, string> = {};
	if (init.type) headers['content-type'] = init.type;
	if (init.origin) headers.origin = init.origin;
	if (init.auth) headers.authorization = init.auth;
	return [
		new Request(`https://postup.now${path}`, {
			method: init.method ?? 'POST',
			headers,
			body: init.method === 'GET' ? undefined : 'x'
		}),
		new URL(`https://postup.now${path}`)
	] as const;
};
const form = 'application/x-www-form-urlencoded';

describe('cross-site form check', () => {
	it('lets the OAuth machine endpoints take a form post with no Origin (OAuth 2.1 clients)', () => {
		for (const p of ['/oauth/token', '/oauth/revoke', '/oauth/register'])
			expect(crossSiteForm(...req(p, { type: form })), p).toBe(false);
		void url;
	});

	it('still refuses a cross-site or Origin-less form post to the consent form and to app forms', () => {
		for (const p of ['/oauth/authorize', '/api/projects', '/settings', '/login']) {
			expect(crossSiteForm(...req(p, { type: form })), `${p} no origin`).toBe(true);
			expect(
				crossSiteForm(
					...req(p, { type: 'multipart/form-data; boundary=x', origin: 'https://evil.example' })
				),
				`${p} evil`
			).toBe(true);
			expect(
				crossSiteForm(...req(p, { type: 'text/plain', origin: 'null' })),
				`${p} null origin`
			).toBe(true);
		}
	});

	it('allows same-origin forms, Sign in with Apple, JSON, GET, and requests with an Authorization header', () => {
		expect(
			crossSiteForm(...req('/oauth/authorize', { type: form, origin: 'https://postup.now' }))
		).toBe(false);
		expect(
			crossSiteForm(
				...req('/auth/apple/callback', { type: form, origin: 'https://appleid.apple.com' })
			)
		).toBe(false);
		expect(crossSiteForm(...req('/api/projects', { type: 'application/json' }))).toBe(false);
		expect(crossSiteForm(...req('/api/projects', { method: 'GET' }))).toBe(false);
		expect(
			crossSiteForm(
				...req('/api/agent/projects/1/cover', {
					type: 'multipart/form-data; boundary=x',
					auth: 'Bearer t'
				})
			)
		).toBe(false);
	});
});
