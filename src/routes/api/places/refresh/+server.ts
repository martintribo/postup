import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env as privateEnv } from '$env/dynamic/private';
import { PUBLIC_MAPBOX_ACCESS_TOKEN } from '$env/static/public';
import { db } from '$lib/server/db';
import { place } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { isCurrentlyOpen } from '$lib/server/places';
import { paidDbStore } from '$lib/server/paid-db';
import {
	GOOGLE_PLACES_DAILY_CAP_DEFAULT,
	MAPBOX_DAILY_CAP_DEFAULT,
	performRefresh,
	readCap
} from '$lib/server/paid';
import { rateLimit, tooMany } from '$lib/server/rate-limit';
import { requireSso } from '$lib/server/sso';

function uniqueViolation(err: unknown): boolean {
	const seen = new Set<unknown>();
	let cur: unknown = err;
	while (cur && typeof cur === 'object' && !seen.has(cur)) {
		seen.add(cur);
		const row = cur as { code?: string; message?: string; cause?: unknown };
		if (row.code === '23505') return true;
		if (typeof row.message === 'string' && /duplicate key|unique constraint/i.test(row.message)) return true;
		cur = row.cause;
	}
	return false;
}

/** Resolve a Google place_id only. Never request photos (ToS 3.2.3(e) / 14.2). */
async function fetchGooglePlaceId(
	name: string,
	lat: number,
	lng: number,
	googleApiKey: string
): Promise<string | null> {
	try {
		const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': googleApiKey,
				'X-Goog-FieldMask': 'places.id'
			},
			body: JSON.stringify({
				textQuery: name,
				locationBias: {
					circle: { center: { latitude: lat, longitude: lng }, radius: 200 }
				},
				maxResultCount: 1
			})
		});

		if (!response.ok) return null;

		const data = await response.json();
		return data.places?.[0]?.id || null;
	} catch {
		return null;
	}
}

export const GET: RequestHandler = async (event) => {
	const { url, locals } = event;
	const id = parseInt(url.searchParams.get('id') || '', 10);
	const tzOffsetParam = url.searchParams.get('tz');
	const tzOffset = tzOffsetParam ? parseInt(tzOffsetParam, 10) : undefined;

	if (isNaN(id)) {
		return json({ error: 'id required' }, { status: 400 });
	}
	const blocked = await requireSso(locals.user?.id);
	if (blocked) return blocked;
	const gate = await rateLimit(event, 'places.refresh');
	if (!gate.ok) return tooMany(gate.retryAfterSec);

	const [existing] = await db.select().from(place).where(eq(place.id, id)).limit(1);
	if (!existing) {
		return json({ error: 'Place not found' }, { status: 404 });
	}

	const accessToken = privateEnv.MAPBOX_ACCESS_TOKEN || PUBLIC_MAPBOX_ACCESS_TOKEN;
	const googleApiKey = privateEnv.GOOGLE_PLACES_API_KEY;
	const now = Date.now();
	const performed = await performRefresh({
		store: paidDbStore(),
		placeId: existing.id,
		updatedAt: existing.updatedAt.getTime(),
		hasGoogleId: Boolean(existing.googlePlaceId),
		mapboxId: existing.mapboxId,
		now,
		mapboxCap: readCap(privateEnv.MAPBOX_DAILY_CAP, MAPBOX_DAILY_CAP_DEFAULT),
		googleCap: readCap(privateEnv.GOOGLE_PLACES_DAILY_CAP, GOOGLE_PLACES_DAILY_CAP_DEFAULT),
		hasMapboxToken: Boolean(accessToken),
		hasGoogleKey: Boolean(googleApiKey),
		log: (reason) => console.warn(`paid: refresh skipped (${reason})`),
		fetchMapbox: async () => {
			const latOffset = 0.005;
			const lngOffset = 0.005 / Math.cos((existing.latitude * Math.PI) / 180);
			const bbox = `${existing.longitude - lngOffset},${existing.latitude - latOffset},${existing.longitude + lngOffset},${existing.latitude + latOffset}`;
			const params = new URLSearchParams({
				access_token: accessToken || '',
				limit: '25',
				language: 'en',
				bbox
			});
			const response = await fetch(
				`https://api.mapbox.com/search/searchbox/v1/category/cafe?${params.toString()}`
			);
			if (!response.ok) return;
			console.info('paid: mapbox upstream refresh');
			const data = await response.json();
			const match = (data.features || []).find((f: any) => f.properties?.mapbox_id === existing.mapboxId);
			if (!match) return;
			const props = match.properties || {};
			const metadata = props.metadata || {};
			const coords = match.geometry?.coordinates || [existing.longitude, existing.latitude];
			await db
				.update(place)
				.set({
					name: props.name || existing.name,
					address: props.full_address || props.address || existing.address,
					latitude: coords[1],
					longitude: coords[0],
					openHours: metadata.open_hours?.periods || existing.openHours,
					website: metadata.website ?? existing.website,
					phone: metadata.phone ?? existing.phone,
					updatedAt: new Date()
				})
				.where(eq(place.id, id));
		},
		fetchGoogle: async () => {
			if (!googleApiKey) return;
			console.info('paid: google_places upstream refresh');
			const googlePlaceId = await fetchGooglePlaceId(existing.name, existing.latitude, existing.longitude, googleApiKey);
			if (!googlePlaceId) return;
			try {
				await db.update(place).set({ googlePlaceId }).where(eq(place.id, id));
			} catch (err) {
				if (!uniqueViolation(err)) throw err;
			}
		}
	});
	if (performed.action === 'deferred') console.warn('paid: refresh skipped (one cafe per burst)');
	if (performed.action === 'closed') console.warn('paid: refresh skipped (store unavailable)');

	// 3. Return the latest data
	const [updated] = await db.select().from(place).where(eq(place.id, id)).limit(1);
	if (!updated) {
		return json({ error: 'Place not found' }, { status: 404 });
	}

	let hours: { isOpen: boolean | null; closesAt: string | null; opensAt: string | null } = { isOpen: null, closesAt: null, opensAt: null };
	try {
		const periods = Array.isArray(updated.openHours) ? updated.openHours : null;
		if (periods) {
			hours = isCurrentlyOpen(periods as any, tzOffset);
		}
	} catch {
		// Bad hours data
	}

	return json(
		{
			place: {
				id: updated.id,
				mapboxId: updated.mapboxId,
				name: updated.name,
				address: updated.address,
				latitude: updated.latitude,
				longitude: updated.longitude,
				category: updated.category,
				claimed: updated.createdBy !== null || updated.sessionId !== null,
				isOpen: hours.isOpen,
				closesAt: hours.closesAt,
				opensAt: hours.opensAt,
				website: updated.website,
				phone: updated.phone,
				googlePlaceId: updated.googlePlaceId,
				parking: updated.parking
			}
		},
		{ headers: { 'x-postup-upstream': String(performed.upstream) } }
	);
};
