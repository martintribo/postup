import { describe, expect, it, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({
	env: { DATABASE_URL: 'postgres://unused@127.0.0.1:1/unused' }
}));
const { authorizationServerMetadata, protectedResourceMetadata, redirectAllowed, OAUTH_SCOPES } =
	await import('./mcp-oauth');

describe('MCP OAuth rules', () => {
	it('allows loopback http (any port) and https redirects only', () => {
		for (const ok of [
			'http://127.0.0.1:33418/callback',
			'http://localhost:5555/cb',
			'http://[::1]:8080/x',
			'https://claude.ai/api/mcp/auth_callback'
		]) {
			expect(redirectAllowed(ok), ok).toBe(true);
		}
		for (const bad of [
			'http://evil.example/cb',
			'javascript:alert(1)',
			'https://a.example/cb#frag',
			'not a url',
			'ftp://127.0.0.1/x'
		]) {
			expect(redirectAllowed(bad), bad).toBe(false);
		}
	});

	it('publishes metadata that points at this origin and requires PKCE S256', () => {
		const o = 'https://postup.now';
		expect(protectedResourceMetadata(o)).toMatchObject({
			resource: 'https://postup.now/mcp',
			authorization_servers: [o]
		});
		const as = authorizationServerMetadata(o);
		expect(as.issuer).toBe(o);
		expect(as.code_challenge_methods_supported).toEqual(['S256']);
		expect(as.token_endpoint_auth_methods_supported).toEqual(['none']);
	});

	it('maps OAuth scopes onto agent scopes', () => {
		expect(OAUTH_SCOPES).toEqual({ drafts: 'projects', updates: 'status', read: 'read' });
	});
});
