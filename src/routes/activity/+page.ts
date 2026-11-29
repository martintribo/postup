import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getActivity } from '$lib/api/client';

/** Client load so the Capacitor bundle can render Activity from /api. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, parent }) => {
	const session = await parent();
	if (!session.user) return { title: 'Activity', signedIn: false as const, items: [] };
	try {
		const { items } = await getActivity(fetch);
		return { title: 'Activity', signedIn: true as const, items };
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
