import { error } from '@sveltejs/kit';
import { ApiError, getPostup, setFollow } from '$lib/api/client';
import { inviteView } from '$lib/components/profile/invite-view';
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
	if (!Number.isInteger(id) || id <= 0) error(404, 'This postup is no longer available');
	try {
		const session = await parent();
		const detail = await getPostup(id, fetch);
		let following = detail.following;
		const hostId = detail.postup.userId;
		if (url.searchParams.get('follow') === '1' && session.user && hostId && !following) {
			await setFollow({ targetType: 'user', targetId: hostId, on: true }, fetch);
			following = true;
		}
		const invite = inviteView(detail);
		return {
			title: invite.title,
			description: invite.description,
			signedIn: !!session.user,
			noTabs: true,
			following,
			invite
		};
	} catch (e) {
		if (e instanceof ApiError) error(e.status, e.message);
		throw e;
	}
};
