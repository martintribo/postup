import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const env: Record<string, string | undefined> = {};
vi.mock('$env/dynamic/private', () => ({ env }));
const { mapboxToken } = await import('./mapbox');

/**
 * A PUBLIC_ token ships in the browser bundle, and anyone can lift it and bill Mapbox with it.
 * The server must use only the secret MAPBOX_ACCESS_TOKEN, and skip Mapbox when it is unset.
 */
describe('mapboxToken', () => {
	afterEach(() => {
		for (const k of Object.keys(env)) delete env[k];
	});

	it('uses the secret token', () => {
		env.MAPBOX_ACCESS_TOKEN = 'sk.secret';
		expect(mapboxToken()).toBe('sk.secret');
	});

	it('never falls back to a public token', () => {
		env.PUBLIC_MAPBOX_ACCESS_TOKEN = 'pk.public';
		expect(mapboxToken()).toBeNull();
	});
});

describe('source', () => {
	function files(dir: string): string[] {
		return readdirSync(dir).flatMap((name) => {
			const path = join(dir, name);
			return statSync(path).isDirectory() ? files(path) : /\.(ts|js|svelte)$/.test(name) && !/\.spec\.ts$/.test(name) ? [path] : [];
		});
	}

	it('does not reference PUBLIC_MAPBOX_ACCESS_TOKEN anywhere', () => {
		const hits = files('src').filter((f) => readFileSync(f, 'utf8').includes('PUBLIC_MAPBOX_ACCESS_TOKEN'));
		expect(hits).toEqual([]);
	});
});
