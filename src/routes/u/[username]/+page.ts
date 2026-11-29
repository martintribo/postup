import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getProfilePage } from '$lib/api/client';

/** Someone's public profile. Own profile also renders here when opened by username. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, params }) => {
	try {
		const page = await getProfilePage(params.username, fetch);
		return {
			title: page.profile.name,
			description: page.profile.bio || `${page.profile.name} on PostUp`,
			...page
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
