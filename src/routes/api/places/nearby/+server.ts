import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { place } from '$lib/server/db/schema';
import { and, gte, lte } from 'drizzle-orm';
import { isCurrentlyOpen, type OpenPeriod } from '$lib/server/places';
import { hadPostup } from '$lib/server/place-history';
import { rateLimit, tooMany } from '$lib/server/rate-limit';

export interface NearbyPlace {
	id: number;
	mapboxId: string | null;
	name: string;
	address: string;
	latitude: number;
	longitude: number;
	category: string | null;
	distance?: number;
	claimed: boolean;
	isOpen: boolean | null;
	closesAt: string | null;
	opensAt: string | null;
	website: string | null;
	phone: string | null;
	googlePlaceId: string | null;
	parking: string | null;
}

/** Places in a box that have had a postup. The map does not ask Mapbox for a catalog. */
async function queryPlacesInBounds(swLat: number, swLng: number, neLat: number, neLng: number) {
	return db
		.select()
		.from(place)
		.where(
			and(
				gte(place.latitude, swLat),
				lte(place.latitude, neLat),
				gte(place.longitude, swLng),
				lte(place.longitude, neLng),
				hadPostup()
			)
		);
}

/** Query all places from DB within a radius (used for lat/lng proximity queries) */
async function queryPlacesNearby(lat: number, lng: number, radiusMiles: number = 20) {
	// Approximate bounding box for the radius
	const latOffset = radiusMiles / 69;
	const lonOffset = radiusMiles / (69 * Math.cos((lat * Math.PI) / 180));
	return queryPlacesInBounds(
		lat - latOffset,
		lng - lonOffset,
		lat + latOffset,
		lng + lonOffset
	);
}

export const GET: RequestHandler = async (event) => {
	const gate = await rateLimit(event, 'places.nearby');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	const url = event.url;
	const lat = parseFloat(url.searchParams.get('lat') || '');
	const lng = parseFloat(url.searchParams.get('lng') || '');
	const tzOffsetParam = url.searchParams.get('tz');
	const tzOffset = tzOffsetParam ? parseInt(tzOffsetParam, 10) : undefined;
	const openOnly = url.searchParams.get('open') === 'true';
	const bbox = url.searchParams.get('bbox');

	if (!bbox && (isNaN(lat) || isNaN(lng))) {
		return json({ error: 'lat/lng or bbox required' }, { status: 400 });
	}

	let dbPlaces;
	try {
		if (bbox) {
			const [swLng, swLat, neLng, neLat] = bbox.split(',').map(Number);
			dbPlaces = await queryPlacesInBounds(swLat, swLng, neLat, neLng);
		} else {
			dbPlaces = await queryPlacesNearby(lat, lng);
		}
	} catch (err) {
		console.error('Places search error:', err);
		return json({ error: 'Internal error' }, { status: 500 });
	}

	try {

		// 3. Compute open/closed status from stored openHours and return
		const places: NearbyPlace[] = dbPlaces.map((p) => {
			let hours: { isOpen: boolean | null; closesAt: string | null; opensAt: string | null } = { isOpen: null, closesAt: null, opensAt: null };
			try {
				const periods = Array.isArray(p.openHours) ? (p.openHours as OpenPeriod[]) : null;
				if (periods) {
					hours = isCurrentlyOpen(periods, tzOffset);
				}
			} catch {
				// Bad hours data — treat as unknown
			}

			return {
				id: p.id,
				mapboxId: p.mapboxId,
				name: p.name,
				address: p.address,
				latitude: p.latitude,
				longitude: p.longitude,
				category: p.category,
				claimed: p.createdBy !== null || p.sessionId !== null,
				isOpen: hours.isOpen,
				closesAt: hours.closesAt,
				opensAt: hours.opensAt,
				website: p.website,
				phone: p.phone,
				googlePlaceId: p.googlePlaceId,
				parking: p.parking
			};
		});

		const filtered = openOnly ? places.filter((p) => p.isOpen === true) : places;

		return json({ places: filtered }, { headers: { 'x-postup-upstream': '0' } });
	} catch (err) {
		console.error('Places search error:', err);
		return json({ error: 'Internal error' }, { status: 500 });
	}
};
