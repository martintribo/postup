import { error } from '@sveltejs/kit';
import { ApiError, listReports } from '$lib/api/client';
import type { PageLoad } from './$types';

/** Stay on the server so a non-admin GET is an HTTP 404. The list still comes from the API. */
export const ssr = true;
export const prerender = false;

export const load: PageLoad = async ({ fetch }) => {
	try {
		const { reports } = await listReports(fetch);
		return { title: 'Reports', reports };
	} catch (e) {
		if (e instanceof ApiError && (e.status === 404 || e.status === 401)) error(404, 'Not found');
		throw e;
	}
};
