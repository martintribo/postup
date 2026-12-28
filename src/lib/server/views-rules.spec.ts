import { describe, expect, it } from 'vitest';
import { isBot, isDocumentRequest, viewPath, viewsAlertLimit } from './views-rules';

const chrome =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

describe('view paths', () => {
	it('keeps ids and drops the query string, hash and trailing slash', () => {
		expect(viewPath('/projects/12')).toBe('/projects/12');
		expect(viewPath('/projects/12/?ref=x#top')).toBe('/projects/12');
		expect(viewPath('/?utm_source=a')).toBe('/');
		expect(viewPath('/u/sam')).toBe('/u/sam');
	});

	it('never counts the API, admin, sign-in, agent, assets or files', () => {
		for (const p of [
			'/api',
			'/api/session',
			'/admin',
			'/admin/activity',
			'/auth/google',
			'/agent/handoff/x',
			'/_app/immutable/a.js',
			'/favicon.ico',
			'/robots.txt',
			'/uploads/a.png',
			'/projects/__data.json',
			'/.well-known/assetlinks.json'
		]) {
			expect(viewPath(p), p).toBeNull();
		}
	});

	it('rejects junk: not a path, protocol-relative, too long, spaces, quotes, control characters, dot-dot', () => {
		for (const p of [
			'',
			'projects',
			'//evil.com',
			'/' + 'a'.repeat(201),
			'/a b',
			'/a"b',
			'/a\u0001b',
			'/a/../b',
			'/%E0%A4%A'
		]) {
			expect(viewPath(p), JSON.stringify(p)).toBeNull();
		}
		expect(viewPath('/places/caf%C3%A9')).toBe('/places/café');
	});
});

describe('bots', () => {
	it('skips crawlers, previews, scripts, headless browsers and a missing user agent', () => {
		for (const ua of [
			'',
			'   ',
			'Googlebot/2.1',
			'Mozilla/5.0 (compatible; bingbot/2.0)',
			'facebookexternalhit/1.1',
			'Slackbot-LinkExpanding 1.0',
			'curl/8.4.0',
			'python-requests/2.31',
			'Mozilla/5.0 HeadlessChrome/120.0',
			'node-fetch',
			'Twitterbot/1.0',
			'WhatsApp/2.23',
			'Discordbot/2.0',
			'AhrefsBot',
			'Go-http-client/1.1'
		]) {
			expect(isBot(ua), ua).toBe(true);
		}
		expect(isBot(null)).toBe(true);
	});

	it('counts real browsers', () => {
		expect(isBot(chrome)).toBe(false);
		expect(
			isBot(
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
			)
		).toBe(false);
	});
});

describe('document requests', () => {
	const base = {
		method: 'GET',
		accept: 'text/html,application/xhtml+xml',
		secFetchDest: 'document',
		purpose: null,
		isDataRequest: false
	};
	it('a browser page load counts', () => {
		expect(isDocumentRequest(base)).toBe(true);
		expect(isDocumentRequest({ ...base, secFetchDest: null })).toBe(true);
	});
	it('POST, JSON, data requests, iframes and prefetches do not', () => {
		expect(isDocumentRequest({ ...base, method: 'POST' })).toBe(false);
		expect(isDocumentRequest({ ...base, accept: 'application/json' })).toBe(false);
		expect(isDocumentRequest({ ...base, isDataRequest: true })).toBe(false);
		expect(isDocumentRequest({ ...base, secFetchDest: 'iframe' })).toBe(false);
		expect(isDocumentRequest({ ...base, purpose: 'prefetch' })).toBe(false);
	});
});

describe('views spike alert', () => {
	it('is off unless ALERT_VIEWS_PER_HOUR is a positive whole number', () => {
		for (const raw of [undefined, '', '0', '-1', '1.5', 'many'])
			expect(viewsAlertLimit(raw)).toBeNull();
		expect(viewsAlertLimit('500')).toBe(500);
	});
});
