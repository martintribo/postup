import { ApiError, getNearby } from '$lib/api/client';
import type { NearbyPayload } from '$lib/contracts';

export const ssr = false;

const CACHE = 'pu.nearby';

export const load = async ({ fetch }): Promise<NearbyPayload & { offline: boolean }> => {
	try {
		const data = await getNearby(fetch);
		if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(CACHE, JSON.stringify(data));
		return { ...data, offline: false };
	} catch (e) {
		if (e instanceof ApiError) throw e;
		const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CACHE) : null;
		if (raw) return { ...(JSON.parse(raw) as NearbyPayload), offline: true };
		return { title: 'Nearby', items: [], weekCount: 0, anyLive: false, projects: [], week: [], area: '', offline: true };
	}
};
