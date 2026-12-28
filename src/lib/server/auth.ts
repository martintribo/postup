import type { RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { sha256 } from '@oslojs/crypto/sha2';
import { encodeBase64url, encodeHexLowerCase } from '@oslojs/encoding';
import { db } from '$lib/server/db';
import * as table from '$lib/server/db/schema';

const DAY_IN_MS = 1000 * 60 * 60 * 24;

export const sessionCookieName = 'auth-session';
export const anonymousSessionCookieName = 'anonymous-session';
export const userLocationCookieName = 'user-location';

export function isSecureRequest(event: RequestEvent): boolean {
	const origin = event.url.origin;
	return origin.startsWith('https://');
}

export function generateSessionToken() {
	const bytes = crypto.getRandomValues(new Uint8Array(18));
	const token = encodeBase64url(bytes);
	return token;
}

export async function createSession(token: string, userId: string) {
	const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
	const session: table.Session = {
		id: sessionId,
		userId,
		expiresAt: new Date(Date.now() + DAY_IN_MS * 30)
	};
	await db.insert(table.session).values(session);
	return session;
}

export async function validateSessionToken(token: string) {
	const sessionId = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
	const [result] = await db
		.select({
			// Adjust user table here to tweak returned data
			user: {
				id: table.user.id,
				username: table.user.username,
				displayName: table.user.displayName,
				avatarUrl: table.user.avatarUrl,
				deletedAt: table.user.deletedAt
			},
			session: table.session
		})
		.from(table.session)
		.innerJoin(table.user, eq(table.session.userId, table.user.id))
		.where(eq(table.session.id, sessionId));

	if (!result) {
		return { session: null, user: null };
	}
	const { session, user } = result;
	if ((user as { deletedAt?: Date | null }).deletedAt) return { session: null, user: null };

	const sessionExpired = Date.now() >= session.expiresAt.getTime();
	if (sessionExpired) {
		await db.delete(table.session).where(eq(table.session.id, session.id));
		return { session: null, user: null };
	}

	const renewSession = Date.now() >= session.expiresAt.getTime() - DAY_IN_MS * 15;
	if (renewSession) {
		session.expiresAt = new Date(Date.now() + DAY_IN_MS * 30);
		await db
			.update(table.session)
			.set({ expiresAt: session.expiresAt })
			.where(eq(table.session.id, session.id));
	}

	return { session, user };
}

export type SessionValidationResult = Awaited<ReturnType<typeof validateSessionToken>>;

export async function invalidateSession(sessionId: string) {
	await db.delete(table.session).where(eq(table.session.id, sessionId));
}

export function setSessionTokenCookie(event: RequestEvent, token: string, expiresAt: Date) {
	event.cookies.set(sessionCookieName, token, {
		expires: expiresAt,
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecureRequest(event)
	});
}

export function deleteSessionTokenCookie(event: RequestEvent) {
	event.cookies.delete(sessionCookieName, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecureRequest(event)
	});
}

// Anonymous session management (for users without authentication)
export function generateAnonymousSessionToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(18));
	const token = encodeBase64url(bytes);
	return token;
}

export function getAnonymousSessionId(token: string): string {
	return encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
}

export function getOrCreateAnonymousSession(event: RequestEvent): string {
	const existingToken = event.cookies.get(anonymousSessionCookieName);
	
	if (existingToken) {
		return getAnonymousSessionId(existingToken);
	}
	
	// Create new anonymous session
	const token = generateAnonymousSessionToken();
	const sessionId = getAnonymousSessionId(token);
	const expiresAt = new Date(Date.now() + DAY_IN_MS * 365); // 1 year expiration
	
	event.cookies.set(anonymousSessionCookieName, token, {
		expires: expiresAt,
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecureRequest(event)
	});
	
	return sessionId;
}

export function getAnonymousSessionIdFromCookie(event: RequestEvent): string | null {
	const token = event.cookies.get(anonymousSessionCookieName);
	if (!token) {
		return null;
	}
	return getAnonymousSessionId(token);
}

// Agent tokens are bearer tokens a user gives to an AI agent.
// The default lifetime is 1 hour. A longer one is minted only when the caller passes ttlMs.
export const AGENT_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour

export function hashToken(token: string): string {
	return encodeHexLowerCase(sha256(new TextEncoder().encode(token)));
}

export function generateAgentToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(24));
	return encodeBase64url(bytes);
}

/** projects: draft anything. status: draft project updates only. read: list and read, no drafts. */
export type AgentScope = 'projects' | 'status' | 'read';

export const AGENT_SCOPES: readonly AgentScope[] = ['projects', 'status', 'read'];

export async function createAgentToken(
	userId: string,
	scope: AgentScope = 'projects',
	ttlMs: number = AGENT_TOKEN_TTL_MS,
	opts: { label?: string | null; autoPublish?: boolean } = {}
): Promise<{ token: string; record: table.AgentToken }> {
	const token = generateAgentToken();
	const id = hashToken(token);
	// agentSessionId is a separate stable id we attach to every change this token makes
	const agentSessionId = generateAgentToken();
	const expiresAt = new Date(Date.now() + ttlMs);
	const [record] = await db
		.insert(table.agentToken)
		.values({ id, userId, agentSessionId, scope, expiresAt, label: opts.label ?? null, autoPublish: opts.autoPublish === true })
		.returning();
	return { token, record };
}

export async function validateAgentToken(
	token: string
): Promise<{ userId: string; agentSessionId: string; tokenId: string; scope: AgentScope; autoPublish: boolean } | null> {
	if (!token) return null;
	const id = hashToken(token);
	const [found] = await db
		.select({ row: table.agentToken, deletedAt: table.user.deletedAt })
		.from(table.agentToken)
		.innerJoin(table.user, eq(table.agentToken.userId, table.user.id))
		.where(eq(table.agentToken.id, id));
	if (!found) return null;
	const { row } = found;
	if (row.revokedAt) return null;
	// A deleted account's tokens are revoked on delete; this also refuses any row that escaped that.
	if (found.deletedAt) return null;
	if (Date.now() >= row.expiresAt.getTime()) return null;
	return {
		userId: row.userId,
		agentSessionId: row.agentSessionId,
		tokenId: row.id,
		scope: (row.scope as AgentScope) ?? 'projects',
		autoPublish: row.autoPublish === true
	};
}

export async function revokeAgentToken(tokenId: string): Promise<void> {
	await db
		.update(table.agentToken)
		.set({ revokedAt: new Date() })
		.where(eq(table.agentToken.id, tokenId));
}
