import { describe, expect, it } from 'vitest';
import { AGENT_TOKEN_HOUR_MS, resolveAgentTokenTtl } from './agent-token-ttl';

describe('resolveAgentTokenTtl', () => {
	it('stays at one hour when days is omitted', () => {
		expect(resolveAgentTokenTtl(undefined, '30')).toEqual({ ok: true, ms: AGENT_TOKEN_HOUR_MS });
		expect(resolveAgentTokenTtl(undefined, undefined)).toEqual({ ok: true, ms: AGENT_TOKEN_HOUR_MS });
	});

	it('rejects extra days when the instance has not opted in', () => {
		expect(resolveAgentTokenTtl(30, undefined).ok).toBe(false);
		expect(resolveAgentTokenTtl(30, '').ok).toBe(false);
	});

	it('allows a demo lifetime up to the configured maximum', () => {
		expect(resolveAgentTokenTtl(30, '30')).toEqual({ ok: true, ms: 30 * 24 * AGENT_TOKEN_HOUR_MS });
		expect(resolveAgentTokenTtl(31, '30').ok).toBe(false);
		expect(resolveAgentTokenTtl(0, '30').ok).toBe(false);
	});

	it('ignores a longer lifetime on a hosted runtime', () => {
		expect(resolveAgentTokenTtl(30, '30', true).ok).toBe(false);
		expect(resolveAgentTokenTtl(undefined, '30', true)).toEqual({ ok: true, ms: AGENT_TOKEN_HOUR_MS });
	});
});
