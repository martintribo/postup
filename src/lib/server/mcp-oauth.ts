import { and, eq, gt, isNull } from 'drizzle-orm';
import { encodeBase64urlNoPadding } from '@oslojs/encoding';
import { sha256 } from '@oslojs/crypto/sha2';
import { db } from '$lib/server/db';
import { agentToken, oauthClient, oauthCode, oauthToken, user } from '$lib/server/db/schema';
import { generateAgentToken, hashToken, type AgentScope } from '$lib/server/auth';

/**
 * OAuth 2.1 for the MCP server at /mcp (docs/agent-drafts.md, "MCP"). PostUp is both the
 * authorization server and the protected resource:
 *   - /.well-known/oauth-protected-resource (RFC 9728) and /.well-known/oauth-authorization-server (RFC 8414)
 *   - dynamic client registration (RFC 7591), public clients only, PKCE S256 required
 *   - the owner approves on /oauth/authorize with their normal sign-in
 *   - a grant is an agent_token row (client_id set), so scopes, "publish without review" and
 *     revoking work exactly as for other agent tokens. Access tokens last 1 hour; refresh
 *     tokens 30 days and rotate on use. Every secret is stored as a SHA-256 hash.
 */

export const ACCESS_TTL_S = 3600;
const REFRESH_TTL_MS = 30 * 24 * 3600e3;
const CODE_TTL_MS = 10 * 60e3;
/** The grant itself; refresh keeps it alive within this, and the owner can revoke it any time. */
const GRANT_TTL_MS = 365 * 24 * 3600e3;

/** OAuth scope names, and the agent scope each one becomes. The default is "drafts". */
export const OAUTH_SCOPES: Record<string, AgentScope> = {
	drafts: 'projects',
	updates: 'status',
	read: 'read'
};
export const SCOPE_TEXT: Record<AgentScope, string> = {
	projects:
		'Read your projects and drafts, and draft new projects, project changes, updates and past postups for you to approve',
	status: 'Read your projects and drafts, and draft project updates for you to approve',
	read: 'Read your projects and drafts (no changes)'
};

export function resourceUrl(origin: string) {
	return `${origin}/mcp`;
}

export function protectedResourceMetadata(origin: string) {
	return {
		resource: resourceUrl(origin),
		authorization_servers: [origin],
		scopes_supported: Object.keys(OAUTH_SCOPES),
		bearer_methods_supported: ['header'],
		resource_name: 'PostUp drafts'
	};
}

export function authorizationServerMetadata(origin: string) {
	return {
		issuer: origin,
		authorization_endpoint: `${origin}/oauth/authorize`,
		token_endpoint: `${origin}/oauth/token`,
		registration_endpoint: `${origin}/oauth/register`,
		revocation_endpoint: `${origin}/oauth/revoke`,
		scopes_supported: Object.keys(OAUTH_SCOPES),
		response_types_supported: ['code'],
		grant_types_supported: ['authorization_code', 'refresh_token'],
		token_endpoint_auth_methods_supported: ['none'],
		code_challenge_methods_supported: ['S256']
	};
}

export type OAuthError = { error: string; error_description: string; status: number };
const oauthError = (error: string, error_description: string, status = 400): OAuthError => ({
	error,
	error_description,
	status
});
export const isOAuthError = (v: unknown): v is OAuthError =>
	!!v && typeof v === 'object' && 'error' in v && 'error_description' in v;

/** Loopback (any port, for CLI clients like Claude Code) or https. No fragments. */
export function redirectAllowed(raw: string): boolean {
	let u: URL;
	try {
		u = new URL(raw);
	} catch {
		return false;
	}
	if (u.hash) return false;
	if (u.protocol === 'https:') return true;
	return (
		u.protocol === 'http:' &&
		(u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '[::1]')
	);
}

export async function registerClient(body: Record<string, unknown> | null) {
	const uris = Array.isArray(body?.redirect_uris)
		? body.redirect_uris.filter((u): u is string => typeof u === 'string')
		: [];
	if (!uris.length || uris.length > 10)
		return oauthError('invalid_redirect_uri', 'Send 1 to 10 redirect_uris');
	const bad = uris.find((u) => !redirectAllowed(u));
	if (bad)
		return oauthError(
			'invalid_redirect_uri',
			`Redirect URIs must be https or loopback http: ${bad.slice(0, 100)}`
		);
	const method = body?.token_endpoint_auth_method;
	if (method !== undefined && method !== 'none')
		return oauthError(
			'invalid_client_metadata',
			'Only public clients (token_endpoint_auth_method "none") are supported'
		);
	const name =
		(typeof body?.client_name === 'string' ? body.client_name.trim() : '').slice(0, 80) ||
		'MCP client';
	const id = `mcp_${generateAgentToken()}`;
	const [row] = await db.insert(oauthClient).values({ id, name, redirectUris: uris }).returning();
	return {
		client_id: row.id,
		client_name: row.name,
		redirect_uris: row.redirectUris,
		client_id_issued_at: Math.floor(row.createdAt.getTime() / 1000),
		token_endpoint_auth_method: 'none',
		grant_types: ['authorization_code', 'refresh_token'],
		response_types: ['code']
	};
}

export type AuthorizeRequest = {
	client: typeof oauthClient.$inferSelect;
	redirectUri: string;
	state: string | null;
	codeChallenge: string;
	scope: string;
	agentScope: AgentScope;
};

/**
 * Check an /oauth/authorize request. Errors that make the redirect untrustworthy (unknown
 * client, bad redirect_uri) are shown to the owner; others go back to the client.
 */
export async function checkAuthorize(
	q: URLSearchParams,
	origin: string
): Promise<AuthorizeRequest | { show: OAuthError } | { redirect: string }> {
	const clientId = q.get('client_id') ?? '';
	const [client] = clientId
		? await db.select().from(oauthClient).where(eq(oauthClient.id, clientId))
		: [];
	if (!client)
		return {
			show: oauthError('invalid_client', 'Unknown client. Add the server again in your MCP client.')
		};
	const redirectUri =
		q.get('redirect_uri') ?? (client.redirectUris.length === 1 ? client.redirectUris[0] : '');
	if (!client.redirectUris.includes(redirectUri))
		return {
			show: oauthError('invalid_request', 'redirect_uri is not registered for this client')
		};
	const state = q.get('state');
	const back = (error: string, description: string) => {
		const u = new URL(redirectUri);
		u.searchParams.set('error', error);
		u.searchParams.set('error_description', description);
		if (state) u.searchParams.set('state', state);
		return { redirect: u.toString() };
	};
	if (q.get('response_type') !== 'code')
		return back('unsupported_response_type', 'response_type must be code');
	const codeChallenge = q.get('code_challenge') ?? '';
	if (q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
		return back('invalid_request', 'PKCE with code_challenge_method S256 is required');
	}
	const resource = q.get('resource');
	if (resource && resource.replace(/\/+$/, '') !== resourceUrl(origin))
		return back('invalid_target', `resource must be ${resourceUrl(origin)}`);
	const asked = (q.get('scope') ?? '').split(/\s+/).filter(Boolean);
	const known = asked.filter((s) => s in OAUTH_SCOPES);
	if (asked.length && !known.length)
		return back('invalid_scope', `scope must be one of ${Object.keys(OAUTH_SCOPES).join(', ')}`);
	// The widest scope asked for wins; nothing asked means "drafts".
	const scope =
		known.includes('drafts') || !known.length
			? 'drafts'
			: known.includes('updates')
				? 'updates'
				: 'read';
	return { client, redirectUri, state, codeChallenge, scope, agentScope: OAUTH_SCOPES[scope] };
}

/** The owner approved: a one-time code for the client. */
export async function issueCode(
	req: AuthorizeRequest,
	userId: string,
	autoPublish: boolean
): Promise<string> {
	const code = generateAgentToken();
	await db.insert(oauthCode).values({
		id: hashToken(code),
		clientId: req.client.id,
		userId,
		redirectUri: req.redirectUri,
		codeChallenge: req.codeChallenge,
		scope: req.scope,
		autoPublish,
		expiresAt: new Date(Date.now() + CODE_TTL_MS)
	});
	const u = new URL(req.redirectUri);
	u.searchParams.set('code', code);
	if (req.state) u.searchParams.set('state', req.state);
	return u.toString();
}

function s256(verifier: string): string {
	return encodeBase64urlNoPadding(sha256(new TextEncoder().encode(verifier)));
}

async function tokensFor(agentSessionId: string, scope: string) {
	const access = generateAgentToken();
	const refresh = generateAgentToken();
	const now = Date.now();
	await db.insert(oauthToken).values([
		{
			id: hashToken(access),
			agentSessionId,
			kind: 'access',
			expiresAt: new Date(now + ACCESS_TTL_S * 1000)
		},
		{
			id: hashToken(refresh),
			agentSessionId,
			kind: 'refresh',
			expiresAt: new Date(now + REFRESH_TTL_MS)
		}
	]);
	return {
		access_token: access,
		token_type: 'Bearer',
		expires_in: ACCESS_TTL_S,
		refresh_token: refresh,
		scope
	};
}

const SCOPE_NAME: Record<AgentScope, string> = {
	projects: 'drafts',
	status: 'updates',
	read: 'read'
};

/** POST /oauth/token. Form fields as in OAuth 2.1; public clients only. */
export async function exchangeToken(f: Record<string, string>, origin: string) {
	if (f.resource && f.resource.replace(/\/+$/, '') !== resourceUrl(origin))
		return oauthError('invalid_target', `resource must be ${resourceUrl(origin)}`);
	if (f.grant_type === 'authorization_code') {
		if (!f.code || !f.code_verifier || !f.client_id)
			return oauthError('invalid_request', 'code, code_verifier and client_id are required');
		const now = new Date();
		// Single use: claim the code before anything else, so a replay finds it used.
		const [code] = await db
			.update(oauthCode)
			.set({ usedAt: now })
			.where(
				and(
					eq(oauthCode.id, hashToken(f.code)),
					isNull(oauthCode.usedAt),
					gt(oauthCode.expiresAt, now)
				)
			)
			.returning();
		if (!code) return oauthError('invalid_grant', 'The code is unknown, expired or already used');
		if (code.clientId !== f.client_id)
			return oauthError('invalid_grant', 'The code was issued to another client');
		if (f.redirect_uri && f.redirect_uri !== code.redirectUri)
			return oauthError('invalid_grant', 'redirect_uri does not match');
		if (s256(f.code_verifier) !== code.codeChallenge)
			return oauthError('invalid_grant', 'code_verifier does not match the code_challenge');
		const [owner] = await db
			.select({ deletedAt: user.deletedAt })
			.from(user)
			.where(eq(user.id, code.userId));
		if (!owner || owner.deletedAt) return oauthError('invalid_grant', 'The account is gone');
		const [client] = await db.select().from(oauthClient).where(eq(oauthClient.id, code.clientId));
		const agentSessionId = generateAgentToken();
		await db.insert(agentToken).values({
			// The grant row's own id is never handed out; clients only ever hold access and refresh tokens.
			id: hashToken(`grant:${generateAgentToken()}`),
			userId: code.userId,
			agentSessionId,
			scope: OAUTH_SCOPES[code.scope] ?? 'projects',
			expiresAt: new Date(Date.now() + GRANT_TTL_MS),
			label: client?.name ?? 'MCP client',
			autoPublish: code.autoPublish,
			clientId: code.clientId
		});
		return tokensFor(agentSessionId, code.scope);
	}
	if (f.grant_type === 'refresh_token') {
		if (!f.refresh_token) return oauthError('invalid_request', 'refresh_token is required');
		const now = new Date();
		// Rotation: the old refresh token is revoked as it is used.
		const [old] = await db
			.update(oauthToken)
			.set({ revokedAt: now })
			.where(
				and(
					eq(oauthToken.id, hashToken(f.refresh_token)),
					eq(oauthToken.kind, 'refresh'),
					isNull(oauthToken.revokedAt),
					gt(oauthToken.expiresAt, now)
				)
			)
			.returning();
		if (!old)
			return oauthError('invalid_grant', 'The refresh token is unknown, expired, used or revoked');
		const grant = await liveGrant(old.agentSessionId);
		if (!grant) return oauthError('invalid_grant', 'The grant was revoked');
		if (f.client_id && grant.clientId && f.client_id !== grant.clientId)
			return oauthError('invalid_grant', 'The refresh token was issued to another client');
		return tokensFor(old.agentSessionId, SCOPE_NAME[grant.scope as AgentScope] ?? 'drafts');
	}
	return oauthError(
		'unsupported_grant_type',
		'grant_type must be authorization_code or refresh_token'
	);
}

/** RFC 7009: revoke one token. Always succeeds, so it can't be used to probe tokens. */
export async function revokeToken(token: string): Promise<void> {
	if (!token) return;
	await db
		.update(oauthToken)
		.set({ revokedAt: new Date() })
		.where(eq(oauthToken.id, hashToken(token)));
}

async function liveGrant(agentSessionId: string) {
	const [row] = await db
		.select({ grant: agentToken, deletedAt: user.deletedAt })
		.from(agentToken)
		.innerJoin(user, eq(agentToken.userId, user.id))
		.where(eq(agentToken.agentSessionId, agentSessionId));
	if (!row || row.grant.revokedAt || row.deletedAt || row.grant.expiresAt.getTime() <= Date.now())
		return null;
	return row.grant;
}

/** Bearer token on /mcp: an OAuth access token, or a plain agent token. Same shape as locals.agent. */
export async function validateMcpToken(token: string) {
	if (!token) return null;
	const now = new Date();
	const [access] = await db
		.select()
		.from(oauthToken)
		.where(
			and(
				eq(oauthToken.id, hashToken(token)),
				eq(oauthToken.kind, 'access'),
				isNull(oauthToken.revokedAt),
				gt(oauthToken.expiresAt, now)
			)
		);
	if (access) {
		const grant = await liveGrant(access.agentSessionId);
		if (!grant) return null;
		return {
			userId: grant.userId,
			agentSessionId: grant.agentSessionId,
			tokenId: grant.id,
			scope: grant.scope as AgentScope,
			autoPublish: grant.autoPublish
		};
	}
	const { validateAgentToken } = await import('$lib/server/auth');
	return validateAgentToken(token);
}
