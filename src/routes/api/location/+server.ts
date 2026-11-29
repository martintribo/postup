import { json, error } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';
import { reverseGeocode } from '$lib/server/location';
import { rateLimit, tooMany } from '$lib/server/rate-limit';
import type { RequestHandler } from './$types';

/** Remember a precise location in the same cookie the home page used to set. */
export const POST: RequestHandler = async (event) => {
	const body = (await event.request.json()) as { latitude?: unknown; longitude?: unknown };
	const latitude = Number(body.latitude);
	const longitude = Number(body.longitude);
	if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) error(400, 'Invalid coordinates');
	const gate = await rateLimit(event, 'location.geocode');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	const geocodeResult = await reverseGeocode(latitude, longitude);
	const city = geocodeResult.locality || geocodeResult.neighborhood || geocodeResult.district;
	event.cookies.set(auth.userLocationCookieName, JSON.stringify({ latitude, longitude, city: city || undefined }), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: auth.isSecureRequest(event),
		maxAge: 60 * 60 * 24 * 90
	});
	return json({ ok: true as const });
};
