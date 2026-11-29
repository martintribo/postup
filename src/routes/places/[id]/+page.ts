import { error } from '@sveltejs/kit';
import { ApiError, getCafe } from '$lib/api/client';

export const ssr = false;

export const load = async ({ fetch, params }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id)) error(404, 'Place not found');
	try {
		return await getCafe(id, fetch);
	} catch (e) {
		if (e instanceof ApiError && e.status === 404) error(404, 'Place not found');
		throw e;
	}
};
