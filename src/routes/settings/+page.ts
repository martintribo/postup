import { ApiError, getMe, listBlocked } from '$lib/api/client';
import type { NotifyPrefs } from '$lib/contracts';
import type { PageLoad } from './$types';

export const ssr = false;
export const prerender = false;

const DEFAULTS: Required<NotifyPrefs> = { requests: true, joins: true, messages: true, follows: false };

/** Settings stays on screen when signed out. The sign-in sheet opens over it. */
export const load: PageLoad = async ({ fetch, parent }) => {
	const session = await parent();
	if (!session.user) return { title: 'Settings', signedIn: false as const, prefs: DEFAULTS, blocked: [] };
	try {
		const [me, blocks] = await Promise.all([getMe(fetch), listBlocked(fetch)]);
		return {
			title: 'Settings',
			signedIn: true as const,
			prefs: { ...DEFAULTS, ...(me.notifyPrefs ?? {}) },
			blocked: blocks.blocked
		};
	} catch (e) {
		if (e instanceof ApiError && e.status === 401) return { title: 'Settings', signedIn: false as const, prefs: DEFAULTS, blocked: [] };
		throw e;
	}
};
