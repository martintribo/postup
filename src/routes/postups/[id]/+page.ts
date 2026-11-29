import { error } from '@sveltejs/kit';
import { ApiError, getPostup } from '$lib/api/client';
import type { PageLoad } from './$types';

/** Client load so the static shell can open a postup without a server load. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, params, url }) => {
	const id = Number(params.id);
	if (!Number.isFinite(id)) error(404, 'This postup does not exist');
	const view = url.searchParams.get('view') === '1' ? ('1' as const) : undefined;
	try {
		return await getPostup(id, fetch, view ? { view } : undefined);
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
