import { json } from '@sveltejs/kit';
import { createPlace, loadCafePicks } from '$lib/server/browse-view';
import type { PlaceInput } from '$lib/contracts';
import type { RequestHandler } from './$types';

/** Cafe picker (where / where-search). */
export const GET: RequestHandler = async (event) => json(await loadCafePicks(event));

export const POST: RequestHandler = async (event) => {
	const body = (await event.request.json()) as PlaceInput;
	return json(await createPlace(event, body), { status: 201 });
};
