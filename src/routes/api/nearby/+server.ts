import { json } from '@sveltejs/kit';
import { loadNearby } from '$lib/server/browse-view';
import type { RequestHandler } from './$types';

/** Nearby tab: photo feed while someone is live, otherwise project update rows. */
export const GET: RequestHandler = async (event) => json(await loadNearby(event));
