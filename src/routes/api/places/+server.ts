import { json } from '@sveltejs/kit';
import { createPlace, loadCafePicks } from '$lib/server/browse-view';
import type { PlaceInput } from '$lib/contracts';
import { rateLimit, tooMany } from '$lib/server/rate-limit';
import { requireSso } from '$lib/server/sso';
import type { RequestHandler } from './$types';

/** Cafe picker (where / where-search). */
export const GET: RequestHandler = async (event) => {
	const gate = await rateLimit(event, 'places.list');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	return json(await loadCafePicks(event));
};

export const POST: RequestHandler = async (event) => {
	const blocked = await requireSso(event.locals.user?.id);
	if (blocked) return blocked;
	const gate = await rateLimit(event, 'places.create');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	const body = (await event.request.json()) as PlaceInput;
	return json(await createPlace(event, body), { status: 201 });
};
