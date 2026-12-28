import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ownerPlaces } from '$lib/server/drafts';
import { needAgent } from '$lib/server/agent-http';

/** Cafes the owner has posted up at, newest first. Use an `id` as `placeId` in a postup draft. */
export const GET: RequestHandler = async ({ locals }) => {
	const agent = needAgent(locals.agent);
	if (agent instanceof Response) return agent;
	return json({ places: await ownerPlaces(agent.userId) });
};
