import { describe, expect, it } from 'vitest';
import { rewriteApiUrl } from './native-api';

const page = 'https://localhost';
const api = 'https://postup.now';

describe('rewriteApiUrl', () => {
	it('sends same-origin api and auth paths to the API host', () => {
		expect(rewriteApiUrl('/api/devices', page, api)).toBe('https://postup.now/api/devices');
		expect(rewriteApiUrl('/api/postups/4/join?x=1', page, api)).toBe('https://postup.now/api/postups/4/join?x=1');
		expect(rewriteApiUrl('/auth/google', page, api)).toBe('https://postup.now/auth/google');
		expect(rewriteApiUrl('https://localhost/api/feed', page, api)).toBe('https://postup.now/api/feed');
	});

	it('leaves pages, other hosts, and already-absolute API calls alone', () => {
		expect(rewriteApiUrl('/login', page, api)).toBeNull();
		expect(rewriteApiUrl('/nearby', page, api)).toBeNull();
		expect(rewriteApiUrl('/apiary', page, api)).toBeNull();
		expect(rewriteApiUrl('https://postup.now/api/devices', page, api)).toBeNull();
		expect(rewriteApiUrl('https://evil.test/api/devices', page, api)).toBeNull();
		expect(rewriteApiUrl('/__data.json', page, api)).toBeNull();
	});
});
