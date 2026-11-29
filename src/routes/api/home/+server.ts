import { json } from '@sveltejs/kit';
import { loadHome } from '$lib/server/browse-view';
import type { RequestHandler } from './$types';

/** Home screen: live rows, lately, and project update rows. */
export const GET: RequestHandler = async (event) => json(await loadHome(event));
