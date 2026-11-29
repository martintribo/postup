import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const ssr = false;
export const prerender = false;

export const load: PageLoad = async ({ parent, url, fetch }) => {
	const session = await parent();
	const raw = url.searchParams.get('next') || '/';
	const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
	if (session.user) redirect(302, next);
	// The page is client-only, so production vs hub is decided on the server.
	let showPassword = false;
	try {
		const res = await fetch('/api/auth/password');
		if (res.ok) {
			const body = (await res.json()) as { enabled?: boolean };
			showPassword = body.enabled === true;
		}
	} catch {
		showPassword = false;
	}
	return { title: 'Sign in', next, providers: session.providers, showPassword };
};
