import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const ssr = false;
export const prerender = false;

export const load: PageLoad = async ({ parent, url }) => {
	const session = await parent();
	const raw = url.searchParams.get('next') || '/';
	const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
	if (session.user) redirect(302, next);
	return { title: 'Sign in', next, providers: session.providers, password: session.password };
};
