import { json, error } from '@sveltejs/kit';
import { loadCafe } from '$lib/server/browse-view';
import type { RequestHandler } from './$types';

/** One cafe: who's here now and the place. */
export const GET: RequestHandler = async (event) => {
	const id = Number(event.params.id);
	if (!Number.isInteger(id)) error(404, 'Place not found');
	return json(await loadCafe(event, id));
};
