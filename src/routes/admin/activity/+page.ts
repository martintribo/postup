import { error } from '@sveltejs/kit';
import { ApiError, getAdminActivity } from '$lib/api/client';
import type { PageLoad } from './$types';

/** Stay on the server so a non-admin GET is an HTTP 404, like /admin/reports. */
export const ssr = true;
export const prerender = false;

export const load: PageLoad = async ({ fetch }) => {
	try {
		return { title: 'Activity', activity: await getAdminActivity(fetch) };
	} catch (e) {
		if (e instanceof ApiError && (e.status === 404 || e.status === 401)) error(404, 'Not found');
		throw e;
	}
};
