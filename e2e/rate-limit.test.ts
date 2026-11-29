import { expect, test } from '@playwright/test';

test('password attempts return 429', async ({ request }) => {
	let status = 0;
	for (let i = 0; i < 30; i++) {
		const res = await request.post('/api/auth/password', {
			data: { mode: 'login', username: `rl${i}user`, password: 'wrong-password' }
		});
		status = res.status();
		if (status === 429) break;
	}
	expect(status).toBe(429);
});
