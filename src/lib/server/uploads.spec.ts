import { afterEach, describe, expect, it, vi } from 'vitest';

const env: Record<string, string | undefined> = {};
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$lib/server/oauth', () => ({ hasSsoAccount: async () => true }));
vi.mock('$lib/server/rate-limit', () => ({ rateLimitSubject: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) }));
const { uploadsOpen, uploadUnavailable } = await import('./uploads');

/** Launch decision: uploads stay off on Vercel until object storage exists. */
describe('uploadsOpen', () => {
	afterEach(() => {
		for (const k of Object.keys(env)) delete env[k];
	});

	it('is on for a local hub', () => {
		expect(uploadsOpen()).toBe(true);
		expect(uploadUnavailable()).toBeNull();
	});

	it('is off on Vercel, preview or production', () => {
		env.VERCEL = '1';
		expect(uploadsOpen()).toBe(false);
		delete env.VERCEL;
		env.VERCEL_ENV = 'preview';
		expect(uploadsOpen()).toBe(false);
	});

	it('can be turned off locally to see the hosted UI', () => {
		env.UPLOADS_OFF = '1';
		expect(uploadsOpen()).toBe(false);
		expect(uploadUnavailable()?.status).toBe(503);
	});
});
