import { json } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { projectChange } from '$lib/server/db/schema';
import { agentDraftView, needAgent } from '$lib/server/agent-http';

/** This token's drafts, newest first, in every state (pending, applied, rejected, withdrawn, published, unpublished). */
export const GET: RequestHandler = async ({ locals, url }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	const status = url.searchParams.get('status');
	const rows = await db
		.select()
		.from(projectChange)
		.where(
			and(
				eq(projectChange.userId, agent.userId),
				eq(projectChange.agentSessionId, agent.agentSessionId),
				...(status ? [eq(projectChange.status, status)] : [])
			)
		)
		.orderBy(desc(projectChange.createdAt))
		.limit(100);
	return json({ drafts: rows.map(agentDraftView) });
};
