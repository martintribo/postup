import { json } from '@sveltejs/kit';
import { searchPlaces } from '$lib/server/browse-view';
import { getUserLocation } from '$lib/server/location';
import { rateLimit, tooMany } from '$lib/server/rate-limit';
import type { RequestHandler } from './$types';

/**
 * Post sheet search over our own cafes, by name or address, nearest first.
 * `lat`/`lng` are the device's position when the browser shared it; otherwise the visitor's
 * best-known location is used. Read-only; rate-limited per IP.
 */
export const GET: RequestHandler = async (event) => {
	const gate = await rateLimit(event, 'places.search');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	const q = event.url.searchParams.get('q') ?? '';
	const lat = Number(event.url.searchParams.get('lat'));
	const lng = Number(event.url.searchParams.get('lng'));
	const near =
		event.url.searchParams.has('lat') && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
			? { latitude: lat, longitude: lng }
			: (await getUserLocation(event)).location;
	return json({ places: await searchPlaces(q, near.latitude, near.longitude) });
};
