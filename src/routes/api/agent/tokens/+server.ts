import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';
import {
	AGENT_SCOPES,
	createAgentToken,
	revokeAgentToken,
	type AgentScope
} from '$lib/server/auth';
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
		agentSessionId: row.agentSessionId,
		label: row.label,
		autoPublish: row.autoPublish,
		mcp: !!row.clientId
	};
}

function cleanLabel(raw: unknown): string | null | undefined {
	if (raw === undefined) return undefined;
	if (raw === null) return null;
	return typeof raw === 'string' ? raw.trim().slice(0, 60) || null : undefined;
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
			return json({ error: `scope must be one of ${AGENT_SCOPES.join(', ')}` }, { status: 400 });
		}
		scope = body.scope as AgentScope;
	}

	const ttl = resolveAgentTokenTtl(
		body && typeof body === 'object' ? (body as { days?: unknown }).days : undefined,
		env.AGENT_TOKEN_MAX_DAYS,
		Boolean(env.VERCEL || env.VERCEL_ENV)
	);
	if (!ttl.ok) return json({ error: ttl.error }, { status: 400 });

	const opts =
		body && typeof body === 'object' ? (body as { label?: unknown; autoPublish?: unknown }) : {};
	const { token, record } = await createAgentToken(locals.user.id, scope, ttl.ms, {
		label: cleanLabel(opts.label) ?? null,
		autoPublish: opts.autoPublish === true
	});
	const handoffUrl = `${url.origin}/agent/handoff/${token}`;

	return json({
		token,
		handoffUrl,
		scope,
		expiresAt: record.expiresAt.toISOString(),
		agentSessionId: record.agentSessionId,
		label: record.label,
		autoPublish: record.autoPublish
	});
};

/** Owner changes a token's label or "publish without review": { id, label?, autoPublish? }. */
export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ error: 'Must be logged in' }, { status: 401 });
	const body = (await request.json().catch(() => null)) as {
		id?: unknown;
		label?: unknown;
		autoPublish?: unknown;
	} | null;
	if (!body || typeof body.id !== 'string')
		return json({ error: 'Body must be { id, label?, autoPublish? }' }, { status: 400 });
	const set: { label?: string | null; autoPublish?: boolean } = {};
	const label = cleanLabel(body.label);
	if (label !== undefined) set.label = label;
	if (typeof body.autoPublish === 'boolean') set.autoPublish = body.autoPublish;
	if (!Object.keys(set).length) return json({ error: 'Nothing to change' }, { status: 400 });
	const [row] = await db
		.update(agentToken)
		.set(set)
		.where(and(eq(agentToken.id, body.id), eq(agentToken.userId, locals.user.id)))
		.returning();
	if (!row) return json({ error: 'Token not found' }, { status: 404 });
	return json({ token: tokenRow(row) });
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
