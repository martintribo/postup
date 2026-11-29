import { getProjects } from '$lib/projects/api';
import type { PageLoad } from './$types';

/** Client load so the Capacitor bundle can render this screen from /api. */
export const ssr = false;

export const load: PageLoad = async ({ fetch, url, parent }) => {
	const f = url.searchParams.get('f');
	const filter = f === 'following' || f === 'mine' ? f : 'all';
	const tab = url.searchParams.get('tab') === 'browse' || url.searchParams.has('f') ? 'browse' : 'updates';
	const [session, list] = await Promise.all([parent(), getProjects(filter, fetch)]);
	return { title: 'Projects', filter, tab, ...list, signedIn: !!session.user };
};
