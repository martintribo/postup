import { json } from '@sveltejs/kit';
import type { Agent, Fail } from './drafts';

/** Shared bits for the /api/agent routes. */
export function needAgent(agent: App.Locals['agent']): Agent | Response {
	if (!agent) return json({ error: 'Invalid or missing agent token' }, { status: 401 });
	return agent;
}

export function fail(f: Fail): Response {
	return json({ error: f.error }, { status: f.status });
}

export function positiveId(raw: string | undefined): number | null {
	const id = Number(raw);
	return Number.isInteger(id) && id > 0 ? id : null;
}

export async function jsonBody(request: Request): Promise<Record<string, unknown> | null> {
	const body = await request.json().catch(() => null);
	return body && typeof body === 'object' && !Array.isArray(body)
		? (body as Record<string, unknown>)
		: null;
}

/** A draft as an agent sees it: its own fields and state, nothing about other drafts. */
export function agentDraftView(d: {
	id: number;
	action: string;
	status: string;
	targetProjectId: number | null;
	payload: unknown;
	edits?: unknown;
	revisions?: unknown;
	createdAt: Date;
	updatedAt?: Date | null;
	reviewedAt?: Date | null;
}) {
	return {
		id: d.id,
		kind: d.action,
		status: d.status,
		projectId: d.targetProjectId,
		fields: d.payload,
		ownerEdited: !!d.edits,
		revisions: d.revisions ?? [],
		createdAt: d.createdAt.toISOString(),
		updatedAt: (d.updatedAt ?? d.createdAt).toISOString(),
		reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null
	};
}
