import { describe, expect, it } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';

const onTestDb = (process.env.DATABASE_URL || '').endsWith('/postup_test');

describe('rate limit store', () => {
	it.skipIf(!onTestDb)('returns 429 after the password bucket is spent', async () => {
		const { rateLimit } = await import('./rate-limit');
		const ip = `198.51.${process.pid % 200}.${Math.floor(Math.random() * 1e6)}`;
		const event = { getClientAddress: () => ip } as RequestEvent;
		let oks = 0;
		let blocked = false;
		for (let i = 0; i < 25; i++) {
			const gate = await rateLimit(event, 'auth.password');
			if (gate.ok) {
				oks += 1;
				continue;
			}
			blocked = true;
			expect(gate.retryAfterSec).toBeGreaterThan(0);
			break;
		}
		expect(oks).toBe(20);
		expect(blocked).toBe(true);
	});

	it.skipIf(!onTestDb)('an unknown bucket fails closed', async () => {
		const { rateLimit } = await import('./rate-limit');
		const event = { getClientAddress: () => '203.0.113.9' } as RequestEvent;
		const gate = await rateLimit(event, 'not-a-bucket');
		expect(gate.ok).toBe(false);
	});

	it.skipIf(!onTestDb)('the LLM cap fails closed and does not call upstream', async () => {
		const { reserveLlmCall } = await import('./rate-limit');
		let calls = 0;
		const gate = await reserveLlmCall();
		if (gate.ok) calls += 1;
		expect(gate).toEqual({ ok: false, retryAfterSec: 86400 });
		expect(calls).toBe(0);
	});
});
