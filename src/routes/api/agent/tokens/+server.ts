import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';
import { AGENT_SCOPES, createAgentToken, revokeAgentToken, type AgentScope } from '$lib/server/auth';
import { resolveAgentTokenTtl } from '$lib/server/agent-token-ttl';
import { rateLimitSubject, tooMany } from '$lib/server/rate-limit';
import { requireSso } from '$lib/server/sso';
import { db } from '$lib/server/db';
import { agentToken } from '$lib/server/db/schema';
import { and, desc, eq, isNull } from 'drizzle-orm';

function tokenRow(row: typeof agentToken.$inferSelect) {
	return {
		id: row.id,
		scope: row.scope,
		expiresAt: row.expiresAt.toISOString(),
		createdAt: row.createdAt.toISOString(),
		revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
		agentSessionId: row.agentSessionId
	};
}

/** Active and revoked tokens for the signed-in user. The secret is not stored, so it is not returned. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Must be logged in' }, { status: 401 });
	const rows = await db
		.select()
		.from(agentToken)
		.where(eq(agentToken.userId, locals.user.id))
		.orderBy(desc(agentToken.createdAt));
	return json({ tokens: rows.map(tokenRow) });
};

export const POST: RequestHandler = async ({ locals, url, request }) => {
	if (!locals.user) {
		return json({ error: 'Must be logged in' }, { status: 401 });
	}
	const denied = await requireSso(locals.user.id);
	if (denied) return denied;
	const gate = await rateLimitSubject('auth.agent-token', locals.user.id);
	if (!gate.ok) return tooMany(gate.retryAfterSec);

	let scope: AgentScope = 'projects';
	const body = await request.json().catch(() => null);
	if (body && typeof body === 'object' && typeof body.scope === 'string') {
		if (!AGENT_SCOPES.includes(body.scope as AgentScope)) {
			return json(
				{ error: `scope must be one of ${AGENT_SCOPES.join(', ')}` },
				{ status: 400 }
			);
		}
		scope = body.scope as AgentScope;
	}

	const ttl = resolveAgentTokenTtl(
		body && typeof body === 'object' ? (body as { days?: unknown }).days : undefined,
		env.AGENT_TOKEN_MAX_DAYS,
		Boolean(env.VERCEL || env.VERCEL_ENV)
	);
	if (!ttl.ok) return json({ error: ttl.error }, { status: 400 });

	const { token, record } = await createAgentToken(locals.user.id, scope, ttl.ms);
	const handoffUrl = `${url.origin}/agent/handoff/${token}`;

	return json({
		token,
		handoffUrl,
		scope,
		expiresAt: record.expiresAt.toISOString(),
		agentSessionId: record.agentSessionId
	});
};

export const DELETE: RequestHandler = async ({ locals, request, url }) => {
	if (!locals.user) {
		return json({ error: 'Must be logged in' }, { status: 401 });
	}

	const body = await request.json().catch(() => null);
	const oneId =
		(body && typeof body === 'object' && typeof (body as { id?: unknown }).id === 'string'
			? (body as { id: string }).id
			: null) || url.searchParams.get('id');

	if (oneId) {
		const [row] = await db
			.select()
			.from(agentToken)
			.where(and(eq(agentToken.id, oneId), eq(agentToken.userId, locals.user.id)));
		if (!row) return json({ error: 'Token not found' }, { status: 404 });
		if (!row.revokedAt) await revokeAgentToken(row.id);
		return json({ revoked: row.revokedAt ? 0 : 1, id: row.id });
	}

	const active = await db
		.select({ id: agentToken.id })
		.from(agentToken)
		.where(and(eq(agentToken.userId, locals.user.id), isNull(agentToken.revokedAt)));

	for (const { id } of active) {
		await revokeAgentToken(id);
	}

	return json({ revoked: active.length });
};
