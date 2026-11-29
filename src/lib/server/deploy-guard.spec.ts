import { describe, expect, it } from 'vitest';
import { adminNames, agentTokenTtlAllowed, mockAllowed, passwordAllowed } from './deploy-guard';

describe('deploy guards', () => {
	it('allows mock sign-in only on a local process', () => {
		expect(mockAllowed({ oauthMock: '1' })).toBe(true);
		expect(mockAllowed({ oauthMock: '1', vercelEnv: 'production' })).toBe(false);
		expect(mockAllowed({ oauthMock: '1', vercelEnv: 'preview' })).toBe(false);
		expect(mockAllowed({ oauthMock: '1', vercel: '1' })).toBe(false);
		expect(mockAllowed({})).toBe(false);
	});

	it('keeps password sign-in off in production unless the flag is exactly 1', () => {
		expect(passwordAllowed({ vercelEnv: 'production' })).toBe(false);
		expect(passwordAllowed({ vercelEnv: 'production', flag: '0' })).toBe(false);
		expect(passwordAllowed({ vercelEnv: 'production', flag: '1' })).toBe(true);
		expect(passwordAllowed({})).toBe(true);
		expect(passwordAllowed({ flag: '0' })).toBe(false);
		expect(passwordAllowed({ vercelEnv: 'preview' })).toBe(true);
	});

	it('drops the hub admin fixture on a hosted runtime', () => {
		expect(adminNames('martin,adminmock', false)).toEqual(['martin', 'adminmock']);
		expect(adminNames('martin,adminmock', true)).toEqual(['martin']);
		expect(adminNames('', true)).toEqual([]);
	});

	it('ignores a longer agent-token lifetime when hosted', () => {
		expect(agentTokenTtlAllowed('30', false)).toBe('30');
		expect(agentTokenTtlAllowed('30', true)).toBeUndefined();
	});
});
