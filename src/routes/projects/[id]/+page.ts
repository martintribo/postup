import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { getProject, setProjectFollow } from '$lib/projects/api';
import type { PageLoad } from './$types';

/**
 * Stay on the server so a shared link's first HTML includes the preview tags.
 * The data is still the client API. The Capacitor shell has no server, so this
 * load runs in the browser there and the page does not prerender.
 */
export const ssr = true;
export const prerender = false;

export const load: PageLoad = async ({ fetch, params, url, parent }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) error(404, 'Project not found');
	try {
		const session = await parent();
		if (url.searchParams.get('follow') === '1' && session.user) {
			await setProjectFollow(id, true, fetch);
		}
		const detail = await getProject(id, fetch);
		const landing = url.searchParams.has('s');
		const name = detail.project.name;
		return {
			...detail,
			title: detail.project.owner ? `${detail.project.owner} is building ${name}` : name,
			description: detail.project.short || `${name} on PostUp`,
			landing,
			noTabs: landing
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
