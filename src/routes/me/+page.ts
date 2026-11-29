import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { ApiError, getProfilePage } from '$lib/api/client';

/**
 * My profile stays on /me.
 * Signed out: the empty screen and the sign-in sheet.
 * Signed in: the same profile the model draws, not a redirect to /u/:username.
 */
export const ssr = false;

export const load: PageLoad = async ({ fetch, parent }) => {
	const session = await parent();
	if (!session.user) return { title: 'Your profile', signedIn: false as const, profile: null };
	try {
		const page = await getProfilePage(session.user.username, fetch);
		return {
			title: page.profile.name,
			description: page.profile.bio || `${page.profile.name} on PostUp`,
			...page,
			isMe: true as const
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
