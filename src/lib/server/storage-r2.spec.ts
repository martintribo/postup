import { describe, expect, it } from 'vitest';

/**
 * Real Cloudflare R2, nonprod bucket only. Skipped unless R2_SMOKE=1 with the nonprod env loaded:
 *
 *   set -a; . ~/.agenthub/library/postup-r2-nonprod.env; set +a
 *   R2_SMOKE=1 npx vitest run --project server src/lib/server/storage-r2.spec.ts
 *
 * Exercises the same code production runs: presigned PUT (content type signed), HEAD, ranged
 * GET, the server-side write-back, public GET through R2_PUBLIC_BASE, the browser CORS
 * preflight, and DELETE. Never prints keys or URLs with signatures.
 */
const on = process.env.R2_SMOKE === '1' && !!process.env.R2_BUCKET && /nonprod/i.test(process.env.R2_BUCKET);

describe.skipIf(!on)('R2 storage (nonprod)', () => {
	it('presigned PUT, HEAD, ranged GET, write-back, public GET, CORS and DELETE', async () => {
		const s = await import('./storage');
		const { sniff } = await import('./media-rules');
		const c = s.r2Config();
		expect(c).not.toBeNull();
		expect(s.mediaStorage()).toBe('r2');
		const key = `media/smoke${Date.now()}${Math.random().toString(36).slice(2, 10)}.png`;
		const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(64).fill(1)]);
		try {
			const put = await s.presignPut(c!, key, 'image/png');
			// The signature binds the content type: a different one is refused.
			const wrong = await fetch(put.url, { method: 'PUT', headers: { 'content-type': 'text/html' }, body: png });
			expect(wrong.status).toBe(403);
			const ok = await fetch(put.url, { method: 'PUT', headers: put.headers, body: png });
			expect(ok.status).toBe(200);

			const head = await s.headObject(key);
			expect(head).toEqual({ size: png.length, type: 'image/png' });
			const first = await s.readRange(key, 0, 16);
			expect(first.length).toBe(16);
			expect(sniff(first)).toBe('image/png');

			// The metadata-stripped copy is written back by the server.
			const cleaned = png.subarray(0, 40);
			await s.putObject(key, cleaned, 'image/png');
			expect((await s.headObject(key))?.size).toBe(40);

			const pub = await fetch(s.publicUrl(key));
			expect(pub.status).toBe(200);
			expect(s.matchMedia(s.publicUrl(key))).toMatchObject({ key, own: true });

			// What a browser on postup.now sends before its PUT.
			const pre = await fetch(put.url, {
				method: 'OPTIONS',
				headers: { origin: 'https://postup.now', 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type' }
			});
			expect(pre.ok).toBe(true);
			expect(pre.headers.get('access-control-allow-origin')).toBe('https://postup.now');
		} finally {
			await s.deleteObject(key);
		}
		expect(await s.headObject(key)).toBeNull();
	});
});
