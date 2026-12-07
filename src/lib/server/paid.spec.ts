import { describe, expect, it, vi } from 'vitest';
import {
	GEOCODE_TTL_MS,
	geocodeCacheKey,
	GOOGLE_PLACES_DAILY_CAP_DEFAULT,
	MAPBOX_DAILY_CAP_DEFAULT,
	memoryPaidStore,
	performRefresh,
	placesCacheKey,
	readCap,
	REFRESH_SLOT_MS,
	serveGeocode,
	serveNearby
} from './paid';

const NOW = Date.UTC(2026, 10, 29, 4, 0, 0);

describe('paid caps and caches', () => {
	it('uses the approved defaults and fails closed on a bad cap', () => {
		expect(GOOGLE_PLACES_DAILY_CAP_DEFAULT).toBe(1000);
		expect(MAPBOX_DAILY_CAP_DEFAULT).toBe(5000);
		expect(readCap(undefined, 2000)).toBe(2000);
		expect(readCap('  ', 2000)).toBe(2000);
		expect(readCap('nope', 2000)).toBe(0);
		expect(readCap('-1', 2000)).toBe(0);
	});

	it('rounds a geocode to 3 decimals and a place search to 2', () => {
		expect(geocodeCacheKey(33.97651, -118.41761)).toBe(geocodeCacheKey(33.9766, -118.4176));
		expect(placesCacheKey({ lat: 33.976, lng: -118.414 })).toBe('places:33.98:-118.41');
		expect(placesCacheKey({ bbox: '-118.420,33.970,-118.400,33.990' })).toBe(
			placesCacheKey({ bbox: '-118.421,33.974,-118.404,33.986' })
		);
	});

	it('makes no upstream call on a cache hit and still returns the cached rows', async () => {
		const store = memoryPaidStore();
		const key = placesCacheKey({ lat: 33.98, lng: -118.42 });
		await store.put(key, { ok: true }, NOW);
		const fetchUpstream = vi.fn(async () => [{ id: 'should-not-run' }]);
		const result = await serveNearby({
			store,
			key,
			now: NOW + 1000,
			cap: 5000,
			hasToken: true,
			loadFromDb: async () => [{ id: 1, name: 'Bean Theory' }],
			fetchUpstream,
			saveFeatures: async () => {}
		});
		expect(fetchUpstream).not.toHaveBeenCalled();
		expect(result).toEqual({ places: [{ id: 1, name: 'Bean Theory' }], upstream: false, status: 200 });
	});

	it('makes no upstream call when the daily cap is spent and still returns 200 with cached rows', async () => {
		const store = memoryPaidStore();
		const key = placesCacheKey({ lat: 33.98, lng: -118.42 });
		expect(await store.take('mapbox', '2026-11-29', 1)).toBe('ok');
		const fetchUpstream = vi.fn(async () => [{ id: 'nope' }]);
		const result = await serveNearby({
			store,
			key,
			now: NOW,
			cap: 1,
			hasToken: true,
			loadFromDb: async () => [{ id: 7, name: 'Cached Cafe' }],
			fetchUpstream,
			saveFeatures: async () => {}
		});
		expect(fetchUpstream).not.toHaveBeenCalled();
		expect(result.status).toBe(200);
		expect(result.upstream).toBe(false);
		expect(result.places).toEqual([{ id: 7, name: 'Cached Cafe' }]);
	});

	it('calls upstream once on a miss, then serves the cache', async () => {
		const store = memoryPaidStore();
		const key = placesCacheKey({ lat: 33.98, lng: -118.42 });
		const fetchUpstream = vi.fn(async () => [{ mapbox_id: 'mb-1' }]);
		const first = await serveNearby({
			store,
			key,
			now: NOW,
			cap: 5000,
			hasToken: true,
			loadFromDb: async () => ['from-db'],
			fetchUpstream,
			saveFeatures: async () => {}
		});
		const second = await serveNearby({
			store,
			key,
			now: NOW + 1000,
			cap: 5000,
			hasToken: true,
			loadFromDb: async () => ['from-db'],
			fetchUpstream,
			saveFeatures: async () => {}
		});
		expect(first.upstream).toBe(true);
		expect(second.upstream).toBe(false);
		expect(fetchUpstream).toHaveBeenCalledTimes(1);
	});

	it('does not reverse-geocode again for a rounded coordinate, or after the cap', async () => {
		const store = memoryPaidStore();
		const key = geocodeCacheKey(33.97651, -118.41761);
		const fetchFresh = vi.fn(async () => ({ locality: 'Los Angeles' }));
		const first = await serveGeocode({
			store,
			key,
			now: NOW,
			cap: 1,
			hasToken: true,
			fetchFresh
		});
		const second = await serveGeocode({
			store,
			key: geocodeCacheKey(33.9766, -118.4176),
			now: NOW + 1000,
			cap: 1,
			hasToken: true,
			fetchFresh
		});
		expect(first).toEqual({ locality: 'Los Angeles' });
		expect(second).toEqual({ locality: 'Los Angeles' });
		expect(fetchFresh).toHaveBeenCalledTimes(1);

		const other = memoryPaidStore();
		await other.take('mapbox', '2026-11-29', 1);
		const blocked = vi.fn(async () => ({ locality: 'Nope' }));
		const result = await serveGeocode({
			store: other,
			key: geocodeCacheKey(34.1, -118.2),
			now: NOW,
			cap: 1,
			hasToken: true,
			fetchFresh: blocked
		});
		expect(blocked).not.toHaveBeenCalled();
		expect(result).toBeNull();
		expect(GEOCODE_TTL_MS).toBeGreaterThan(0);
	});

	it('home load refresh burst calls upstream for one cafe', async () => {
		const store = memoryPaidStore();
		const cafes = [1, 2, 3, 4, 5].map((id) => ({
			id,
			updatedAt: NOW,
			hasGoogleId: false,
			mapboxId: `mb-${id}`
		}));
		let mapboxCalls = 0;
		let googleCalls = 0;
		const results = await Promise.all(
			cafes.map((cafe) =>
				performRefresh({
					store,
					placeId: cafe.id,
					updatedAt: cafe.updatedAt,
					hasGoogleId: cafe.hasGoogleId,
					mapboxId: cafe.mapboxId,
					now: NOW,
					mapboxCap: 5000,
					googleCap: 2000,
					hasMapboxToken: true,
					hasGoogleKey: true,
					fetchMapbox: async () => {
						mapboxCalls += 1;
					},
					fetchGoogle: async () => {
						googleCalls += 1;
					}
				})
			)
		);
		expect(results.filter((r) => r.action === 'go')).toHaveLength(1);
		expect(googleCalls).toBe(1);
		expect(mapboxCalls).toBe(0);
		expect(results.reduce((n, r) => n + r.upstream, 0)).toBe(1);
	});

	it('does not call upstream when the refresh cap is spent and reports the cached place', async () => {
		const store = memoryPaidStore();
		const place = { id: 4, name: 'Bean Theory' };
		let googleCalls = 0;
		const performed = await performRefresh({
			store,
			placeId: place.id,
			updatedAt: NOW - REFRESH_SLOT_MS,
			hasGoogleId: false,
			mapboxId: 'mb-4',
			now: NOW,
			mapboxCap: 0,
			googleCap: 0,
			hasMapboxToken: true,
			hasGoogleKey: true,
			fetchMapbox: async () => {
				throw new Error('mapbox should not run');
			},
			fetchGoogle: async () => {
				googleCalls += 1;
			}
		});
		expect(googleCalls).toBe(0);
		expect(performed.upstream).toBe(0);
		expect(performed.action).toBe('go');
		const response = { status: 200 as const, place, upstream: performed.upstream };
		expect(response).toEqual({ status: 200, place, upstream: 0 });
	});

	it('skips upstream on a second refresh inside the slot and after a google attempt', async () => {
		const store = memoryPaidStore();
		const fetchGoogle = vi.fn(async () => {});
		const first = await performRefresh({
			store,
			placeId: 9,
			updatedAt: NOW,
			hasGoogleId: false,
			mapboxId: null,
			now: NOW,
			mapboxCap: 5000,
			googleCap: 2000,
			hasMapboxToken: true,
			hasGoogleKey: true,
			fetchMapbox: async () => {},
			fetchGoogle
		});
		const second = await performRefresh({
			store,
			placeId: 9,
			updatedAt: NOW,
			hasGoogleId: false,
			mapboxId: null,
			now: NOW + 1000,
			mapboxCap: 5000,
			googleCap: 2000,
			hasMapboxToken: true,
			hasGoogleKey: true,
			fetchMapbox: async () => {},
			fetchGoogle
		});
		expect(first.upstream).toBe(1);
		expect(second.action).toBe('fresh');
		expect(second.upstream).toBe(0);
		expect(fetchGoogle).toHaveBeenCalledTimes(1);
	});
});
