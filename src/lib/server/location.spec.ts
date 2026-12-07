import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('$env/dynamic/public', () => ({ env: {} }));
import { guessLocation } from './guess-location';

describe('guessLocation', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('uses Vercel edge headers first', async () => {
		const h = new Headers({ 'x-vercel-ip-latitude': '34.1', 'x-vercel-ip-longitude': '-118.3', 'x-vercel-ip-city': 'Los%20Angeles' });
		const r = await guessLocation(h);
		expect(r).toMatchObject({ latitude: 34.1, longitude: -118.3, city: 'Los Angeles', source: 'edge' });
	});

	it('uses the launch area without a network call when the edge headers are missing', async () => {
		// The old fallback sent the visitor's IP to ip-api.com over plain HTTP.
		const f = vi.fn();
		vi.stubGlobal('fetch', f);
		const r = await guessLocation(new Headers({ 'x-forwarded-for': '8.8.8.8, 10.0.0.1' }));
		expect(r).toMatchObject({ source: 'default', latitude: 33.9765 });
		expect(f).not.toHaveBeenCalled();
	});

	it('ignores edge headers that are not numbers', async () => {
		const r = await guessLocation(new Headers({ 'x-vercel-ip-latitude': 'nope', 'x-vercel-ip-longitude': '-118.3' }));
		expect(r.source).toBe('default');
	});
});
