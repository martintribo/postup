import { json } from '@sveltejs/kit';
import type { ProfilePage, PublicProfile } from '$lib/contracts';
import { listRequests } from '$lib/server/join';
import { getProfile, isFollowing } from '$lib/server/profile';
import { isBlockedBetween } from '$lib/server/safety';
import type { RequestHandler } from './$types';

/** Public profile, and the signed-in person's own profile when the names match. */
export const GET: RequestHandler = async ({ params, locals }) => {
	const found = await getProfile(params.username);
	if (!found) return json({ error: 'Profile not found' }, { status: 404 });
	if (locals.user && locals.user.id !== found.id && (await isBlockedBetween(locals.user.id, found.id))) {
		return json({ error: 'Profile not found' }, { status: 404 });
	}
	const isMe = locals.user?.id === found.id;
	let requests = 0;
	if (isMe && found.live) {
		requests = (await listRequests(found.live.id)).filter((r) => r.status === 'pending').length;
	}
	const profile: PublicProfile = { ...found, since: found.since ?? '' };
	const body: ProfilePage = {
		profile,
		isMe,
		requests,
		signedIn: !!locals.user,
		following: locals.user && !isMe ? await isFollowing(locals.user.id, 'user', found.id) : false
	};
	return json(body);
};
