/** Daily paid-API budget and short-lived caches. Fail closed: a store error never calls upstream. */

/** Server Text Search (IDs Only) calls a day. Matches the Cloud quota in docs/release-cost.md. */
export const GOOGLE_PLACES_DAILY_CAP_DEFAULT = 1000;
export const MAPBOX_DAILY_CAP_DEFAULT = 5000;
/** Nearby cafe search bucket. Two decimals is about a kilometre. */
export const PLACES_TTL_MS = 6 * 60 * 60 * 1000;
/** City names at three decimals (about 100m) stay put. */
export const GEOCODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_TTL_MS = 24 * 60 * 60 * 1000;
/** One cafe may call upstream per this window, even if the map fires many refreshes. */
export const REFRESH_SLOT_MS = 20_000;

export type PaidProvider = 'google_places' | 'mapbox';
export type SpendResult = 'ok' | 'cap' | 'closed';

export interface CacheRead {
	ok: boolean;
	value: unknown | null;
}

export interface PaidStore {
	get(key: string, now: number, ttlMs: number): Promise<CacheRead>;
	put(key: string, payload: unknown, now: number): Promise<void>;
	take(provider: PaidProvider, day: string, cap: number): Promise<SpendResult>;
	claimRefresh(now: number, gapMs: number): Promise<'go' | 'busy' | 'closed'>;
}

export function readCap(raw: string | undefined, fallback: number): number {
	if (raw == null || raw.trim() === '') return fallback;
	const n = Number(raw);
	if (!Number.isFinite(n) || n < 0) return 0;
	return Math.floor(n);
}

export function utcDay(now: number): string {
	return new Date(now).toISOString().slice(0, 10);
}

export function roundCoord(n: number, decimals: number): number {
	const f = 10 ** decimals;
	return Math.round(n * f) / f;
}

export function geocodeCacheKey(latitude: number, longitude: number): string {
	return `geocode:${roundCoord(latitude, 3)}:${roundCoord(longitude, 3)}`;
}

export function placesCacheKey(input: { lat?: number; lng?: number; bbox?: string | null }): string {
	if (input.bbox) {
		const parts = input.bbox.split(',').map((s) => Number(s.trim()));
		if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
			return `places:bbox:${parts.map((n) => roundCoord(n, 2)).join(',')}`;
		}
	}
	return `places:${roundCoord(input.lat ?? 0, 2)}:${roundCoord(input.lng ?? 0, 2)}`;
}

export function memoryPaidStore(): PaidStore {
	const rows = new Map<string, { payload: unknown; at: number }>();
	const spend = new Map<string, number>();
	let slotAt: number | null = null;
	return {
		async get(key, now, ttlMs) {
			const row = rows.get(key);
			if (!row || now - row.at > ttlMs) return { ok: true, value: null };
			return { ok: true, value: row.payload };
		},
		async put(key, payload, now) {
			rows.set(key, { payload, at: now });
		},
		async take(provider, day, cap) {
			if (cap <= 0) return 'cap';
			const k = `${provider}:${day}`;
			const next = (spend.get(k) ?? 0) + 1;
			if (next > cap) return 'cap';
			spend.set(k, next);
			return 'ok';
		},
		async claimRefresh(now, gapMs) {
			if (slotAt != null && now - slotAt < gapMs) return 'busy';
			slotAt = now;
			return 'go';
		}
	};
}

export async function serveNearby<T>(opts: {
	store: PaidStore;
	key: string;
	now: number;
	cap: number;
	hasToken: boolean;
	loadFromDb: () => Promise<T>;
	fetchUpstream: () => Promise<unknown[] | null>;
	saveFeatures: (features: unknown[]) => Promise<void>;
	log?: (reason: string) => void;
}): Promise<{ places: T; upstream: boolean; status: 200 }> {
	const cached = await opts.store.get(opts.key, opts.now, PLACES_TTL_MS);
	let upstream = false;
	if (!cached.ok) {
		opts.log?.('store unavailable');
	} else if (cached.value) {
		/* fresh bucket */
	} else if (!opts.hasToken) {
		opts.log?.('unconfigured');
	} else {
		const spent = await opts.store.take('mapbox', utcDay(opts.now), opts.cap);
		if (spent !== 'ok') {
			opts.log?.(spent === 'cap' ? 'daily cap' : 'store unavailable');
		} else {
			upstream = true;
			try {
				const features = await opts.fetchUpstream();
				if (features) {
					await opts.saveFeatures(features);
					await opts.store.put(opts.key, { ok: true }, opts.now);
				}
			} catch {
				opts.log?.('upstream failed');
			}
		}
	}
	return { places: await opts.loadFromDb(), upstream, status: 200 };
}

export async function serveGeocode<T>(opts: {
	store: PaidStore;
	key: string;
	now: number;
	cap: number;
	hasToken: boolean;
	fetchFresh: () => Promise<T | null>;
	log?: (reason: string) => void;
}): Promise<T | null> {
	const cached = await opts.store.get(opts.key, opts.now, GEOCODE_TTL_MS);
	if (!cached.ok) {
		opts.log?.('store unavailable');
		return null;
	}
	if (cached.value) return cached.value as T;
	if (!opts.hasToken) {
		opts.log?.('unconfigured');
		return null;
	}
	const spent = await opts.store.take('mapbox', utcDay(opts.now), opts.cap);
	if (spent !== 'ok') {
		opts.log?.(spent === 'cap' ? 'daily cap' : 'store unavailable');
		return null;
	}
	try {
		const value = await opts.fetchFresh();
		if (value) await opts.store.put(opts.key, value, opts.now);
		return value;
	} catch {
		opts.log?.('upstream failed');
		return null;
	}
}

export async function performRefresh(opts: {
	store: PaidStore;
	placeId: number;
	updatedAt: number;
	hasGoogleId: boolean;
	mapboxId: string | null;
	now: number;
	mapboxCap: number;
	googleCap: number;
	hasMapboxToken: boolean;
	hasGoogleKey: boolean;
	fetchMapbox: () => Promise<void>;
	fetchGoogle: () => Promise<void>;
	log?: (reason: string) => void;
}): Promise<{ upstream: number; action: 'fresh' | 'deferred' | 'closed' | 'go' }> {
	const googleTried = await opts.store.get(`gplace:${opts.placeId}`, opts.now, REFRESH_TTL_MS);
	if (!googleTried.ok) return { upstream: 0, action: 'closed' };
	const mapboxFresh = opts.now - opts.updatedAt < REFRESH_TTL_MS;
	const googleFresh = opts.hasGoogleId || googleTried.value != null;
	if (mapboxFresh && googleFresh) return { upstream: 0, action: 'fresh' };

	const slot = await opts.store.claimRefresh(opts.now, REFRESH_SLOT_MS);
	if (slot === 'closed') return { upstream: 0, action: 'closed' };
	if (slot === 'busy') return { upstream: 0, action: 'deferred' };

	let upstream = 0;
	if (!mapboxFresh && opts.hasMapboxToken && opts.mapboxId) {
		const spent = await opts.store.take('mapbox', utcDay(opts.now), opts.mapboxCap);
		if (spent === 'ok') {
			upstream += 1;
			try {
				await opts.fetchMapbox();
			} catch {
				opts.log?.('mapbox upstream failed');
			}
		} else {
			opts.log?.(spent === 'cap' ? 'mapbox daily cap' : 'mapbox store unavailable');
		}
	}
	if (!googleFresh && opts.hasGoogleKey) {
		const spent = await opts.store.take('google_places', utcDay(opts.now), opts.googleCap);
		if (spent === 'ok') {
			upstream += 1;
			try {
				await opts.fetchGoogle();
				await opts.store.put(`gplace:${opts.placeId}`, { tried: true }, opts.now);
			} catch {
				opts.log?.('google upstream failed');
			}
		} else {
			opts.log?.(spent === 'cap' ? 'google daily cap' : 'google store unavailable');
		}
	}
	return { upstream, action: 'go' };
}
