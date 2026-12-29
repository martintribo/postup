import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { receiveLocalPut } from '$lib/server/media';

/** Hub only (no R2): the one-time PUT target that stands in for R2's presigned URL. 404 in production. */
export const PUT: RequestHandler = async ({ params, url, request }) => {
	const r = await receiveLocalPut(params.id, url.searchParams.get('ticket') ?? '', request);
	if ('error' in r) return json({ error: r.error }, { status: r.status });
	return json(r);
};
