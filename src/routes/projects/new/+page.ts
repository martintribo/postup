import type { PageLoad } from './$types';

export const ssr = false;

export const load: PageLoad = async ({ parent }) => {
	const session = await parent();
	return { title: 'New project', signedIn: !!session.user };
};
