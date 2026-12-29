import { afterEach, describe, expect, it, vi } from 'vitest';

const env: Record<string, string | undefined> = {};
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$lib/server/oauth', () => ({ hasSsoAccount: async () => true }));
vi.mock('$lib/server/rate-limit', () => ({ rateLimitSubject: async () => ({ ok: true }), tooMany: () => new Response(null, { status: 429 }) }));
const { uploadsOpen, uploadUnavailable } = await import('./uploads');

/** Uploads are on with somewhere durable to put files: R2 when configured, local disk on a hub. */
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

	it('is on on Vercel once all five R2 settings are set, and off with any missing', () => {
		env.VERCEL = '1';
		env.VERCEL_ENV = 'production';
		Object.assign(env, { R2_ACCOUNT_ID: 'acct', R2_ACCESS_KEY_ID: 'k', R2_SECRET_ACCESS_KEY: 's', R2_BUCKET: 'b' });
		expect(uploadsOpen()).toBe(false);
		env.R2_PUBLIC_BASE = 'https://media.example';
		expect(uploadsOpen()).toBe(true);
		delete env.R2_BUCKET;
		expect(uploadsOpen()).toBe(false);
	});

	it('can be turned off locally to see the hosted UI', () => {
		env.UPLOADS_OFF = '1';
		expect(uploadsOpen()).toBe(false);
		expect(uploadUnavailable()?.status).toBe(503);
	});
});
