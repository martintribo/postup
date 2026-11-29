import { getProjectBoard } from '$lib/projects/api';
import type { PageLoad } from './$types';

export const ssr = false;

export const load: PageLoad = async ({ fetch }) => {
	const board = await getProjectBoard(fetch);
	return {
		title: 'Projects · agent changes',
		projects: board.projects.map((p) => ({
			...p,
			createdAt: new Date(p.createdAt),
			updatedAt: new Date(p.updatedAt),
			lastPostUpAt: p.lastPostUpAt ? new Date(p.lastPostUpAt) : null,
			statuses: p.statuses.map((s) => ({ ...s, occurredAt: new Date(s.occurredAt) }))
		})),
		pendingChanges: board.pendingChanges
	};
};
