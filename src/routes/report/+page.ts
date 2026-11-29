import { error } from '@sveltejs/kit';
import { ApiError, getPerson } from '$lib/api/client';
import type { PageLoad } from './$types';

const TYPES = ['post', 'user', 'message', 'project'] as const;

export const ssr = false;
export const prerender = false;

/** /report?type=post|user|message|project&id=…&uid=<person>&name=&back=<path> */
export const load: PageLoad = async ({ url, parent, fetch }) => {
	const type = url.searchParams.get('type') ?? '';
	const id = url.searchParams.get('id') ?? '';
	if (!(TYPES as readonly string[]).includes(type) || !id) error(404, 'Nothing to report');
	const session = await parent();
	const uid = url.searchParams.get('uid');
	let name = url.searchParams.get('name');
	if (!name && uid) {
		try {
			name = (await getPerson(uid, fetch)).name;
		} catch (e) {
			if (!(e instanceof ApiError)) throw e;
			name = null;
		}
	}
	const back = url.searchParams.get('back');
	return {
		title: 'Report',
		noTabs: true,
		signedIn: !!session.user,
		target: { type, id, uid: uid && uid !== session.user?.id ? uid : null, name },
		back: back && back.startsWith('/') && !back.startsWith('//') ? back : '/'
	};
};
