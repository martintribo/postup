import type { RequestEvent } from '@sveltejs/kit';
import type { Postup, PostupPage } from '$lib/contracts';
import { config } from '$lib/config';
import { flag } from '$lib/flags';
import { myRequest, listRequests, approvedCount } from '$lib/server/join';
import { getUserLocation } from '$lib/server/location';
import { isFollowing } from '$lib/server/profile';
import { isBlockedBetween } from '$lib/server/safety';
import { getPostup } from '$lib/server/postup-manage';

export class PostupPageError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
		this.name = 'PostupPageError';
	}
}

/** Same payload as the postup page load, without the owner's project list. */
export async function loadPostupPage(event: RequestEvent): Promise<PostupPage> {
	const { params, locals } = event;
	const p = await getPostup(Number(params.id));
	if (!p) throw new PostupPageError(404, 'This postup does not exist');
	const isOwner = !!locals.user && locals.user.id === p.userId;
	if (locals.user && p.userId && !isOwner && (await isBlockedBetween(locals.user.id, p.userId))) {
		throw new PostupPageError(404, 'This postup does not exist');
	}
	const mine = locals.user && !isOwner ? await myRequest(p.id, locals.user.id) : null;
	const approved = mine?.status === 'approved';
	const hideCafe = config.askHidesCafe && p.joinMode === 'ask' && !isOwner && !approved;
	const area = p.neighborhood || p.locality || 'nearby';
	const postup: Postup = {
		...p,
		placeName: hideCafe ? null : p.placeName,
		placeId: hideCafe ? null : p.placeId,
		location: hideCafe ? `a cafe in ${area}` : p.location,
		latitude: hideCafe ? null : p.latitude,
		longitude: hideCafe ? null : p.longitude,
		startTime: p.startTime.toISOString(),
		endsAt: p.endsAt.toISOString()
	};
	const joined = await approvedCount(p.id);
	const all = await listRequests(p.id);
	const joiners = all
		.filter((r) => r.status === 'approved')
		.map((r) => ({ id: r.id, name: r.name, avatarUrl: r.avatarUrl, at: r.createdAt.toISOString() }));
	const { location } = await getUserLocation(event);
	let miles: number | null = null;
	if (postup.latitude != null && postup.longitude != null) {
		const R = Math.PI / 180;
		miles =
			3959 *
			Math.acos(
				Math.min(
					1,
					Math.cos(location.latitude * R) * Math.cos(postup.latitude * R) * Math.cos((postup.longitude - location.longitude) * R) +
						Math.sin(location.latitude * R) * Math.sin(postup.latitude * R)
				)
			);
	}
	return {
		title: `${p.displayName || p.name} at ${postup.placeName || postup.location}`,
		postup,
		hideCafe,
		isOwner,
		joinEnabled: flag('join'),
		chatEnabled: flag('chat'),
		shareEnabled: flag('share_links'),
		signedIn: !!locals.user,
		myRequest: mine ? { id: mine.id, status: mine.status } : null,
		requests: isOwner
			? all.filter((r) => r.status === 'pending').map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
			: [],
		joiners,
		noTabs:
			!isOwner &&
			p.state === 'live' &&
			(event.url.searchParams.get('view') === '1' || !(mine && (mine.status === 'approved' || mine.status === 'pending'))) &&
			!(!!p.capacity && joined >= p.capacity && !mine),
		miles,
		center:
			postup.latitude != null && postup.longitude != null
				? { latitude: postup.latitude, longitude: postup.longitude }
				: { latitude: config.launchArea.latitude, longitude: config.launchArea.longitude },
		following: locals.user && p.userId && !isOwner ? await isFollowing(locals.user.id, 'user', p.userId) : false,
		joinedCount: joined,
		full: !!p.capacity && joined >= p.capacity
	};
}
