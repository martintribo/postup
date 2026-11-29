import { ApiError, getHome } from '$lib/api/client';
import type { HomePayload } from '$lib/contracts';

export const ssr = false;

const CACHE = 'pu.home';

/** Home reads GET /api/home. A failed network keeps the last payload for the offline screen. */
export const load = async ({ fetch, url }): Promise<{ home: HomePayload | null; offline: boolean }> => {
	const lat = url.searchParams.get('lat');
	const lng = url.searchParams.get('lng');
	const fetchHome: typeof fetch = (input, init) => {
		if ((lat == null && lng == null) || typeof input !== 'string' || !input.startsWith('/api/home')) return fetch(input, init);
		const next = new URL(input, url.origin);
		if (lat != null && lat.trim() !== '') next.searchParams.set('lat', lat);
		if (lng != null && lng.trim() !== '') next.searchParams.set('lng', lng);
		return fetch(`${next.pathname}${next.search}`, init);
	};
	try {
		const home = await getHome(fetchHome);
		if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(CACHE, JSON.stringify(home));
		return { home, offline: false };
	} catch (e) {
		if (e instanceof ApiError) throw e;
		const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CACHE) : null;
		if (!raw) return { home: null, offline: true };
		return { home: JSON.parse(raw) as HomePayload, offline: true };
	}
};
