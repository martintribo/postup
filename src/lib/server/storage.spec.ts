import { describe, expect, it, vi } from 'vitest';
vi.mock('$env/dynamic/private', () => ({ env: {} }));
const { presignPut, PUT_TTL_SEC } = await import('./storage');

const c = {
	accountId: 'acct',
	accessKeyId: 'AKIDEXAMPLE',
	secretAccessKey: 'secret',
	bucket: 'b',
	publicBase: 'https://m.example'
};

/** Security fix 2026-12-29: a presigned PUT must be single-use and exactly the declared size. */
describe('presignPut', () => {
	it('signs content-type, the exact content-length and if-none-match: *, for 5 minutes', async () => {
		const put = await presignPut(c, 'media/AbCdEfGhIjKlMnOpQrStUvWx.png', 'image/png', 1234);
		const u = new URL(put.url);
		expect(u.searchParams.get('X-Amz-SignedHeaders')).toBe(
			'content-length;content-type;host;if-none-match'
		);
		expect(u.searchParams.get('X-Amz-Expires')).toBe('300');
		expect(PUT_TTL_SEC).toBe(300);
		expect(put.headers).toEqual({
			'content-type': 'image/png',
			'content-length': '1234',
			'if-none-match': '*'
		});
	});
});
