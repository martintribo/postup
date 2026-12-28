import { json } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { config } from '$lib/config';
import { db } from '$lib/server/db';
import { place, post, project } from '$lib/server/db/schema';
import { reverseGeocode } from '$lib/server/location';
import { computeEndsAt, liveCondition, upsertGooglePlace } from '$lib/server/postups';
import { guardUpload, saveImage } from '$lib/server/uploads';
import { requireSso } from '$lib/server/sso';
import { rateLimit } from '$lib/server/rate-limit';
import { alertActivity } from '$lib/server/alerts';

/** The poster's own live postup and projects. Signed out returns empty lists. */
export const GET: RequestHandler = async ({ locals, url }) => {
	if (url.searchParams.get('mine') !== '1') return json({ error: 'Use ?mine=1' }, { status: 400 });
	const user = locals.user;
	if (!user) return json({ live: null, projects: [] });

	const [row] = await db
		.select({
			id: post.id,
			location: post.location,
			placeName: place.name,
			endsAt: post.endsAt,
			startTime: post.startTime,
			hours: post.hours
		})
		.from(post)
		.leftJoin(place, eq(post.placeId, place.id))
		.where(and(eq(post.userId, user.id), liveCondition))
		.orderBy(desc(post.startTime))
		.limit(1);

	const projects = await db
		.select({ id: project.id, name: project.name })
		.from(project)
		.where(and(eq(project.userId, user.id), eq(project.active, true)))
		.orderBy(desc(project.updatedAt));

	const live = row
		? {
				id: row.id,
				placeName: row.placeName || row.location,
				endsAt: (row.endsAt ?? new Date(row.startTime.getTime() + row.hours * 3600_000)).toISOString()
			}
		: null;
	return json({ live, projects });
};

function num(v: unknown): number | null {
	const n = typeof v === 'number' ? v : Number(v);
	return Number.isFinite(n) ? n : null;
}

function str(v: unknown): string {
	return typeof v === 'string' ? v.trim() : '';
}

/** Create a postup. JSON, or multipart when the optional spot photo is attached. */
export const POST: RequestHandler = async (event) => {
	const user = event.locals.user;
	if (!user) return json({ error: 'Sign in to post up' }, { status: 401 });
	const denied = await requireSso(user.id);
	if (denied) return denied;

	const ct = event.request.headers.get('content-type') || '';
	let raw: Record<string, unknown>;
	let photo: FormDataEntryValue | null = null;
	if (ct.includes('multipart/form-data')) {
		const fd = await event.request.formData();
		photo = fd.get('photo');
		raw = {};
		for (const [k, v] of fd.entries()) if (typeof v === 'string') raw[k] = v;
	} else {
		const body = (await event.request.json().catch(() => null)) as Record<string, unknown> | null;
		if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
		raw = body;
	}

	const activityIn = str(raw.activity);
	const projectId = num(raw.projectId);
	const placeName = str(raw.placeName);
	const latitude = num(raw.latitude);
	const longitude = num(raw.longitude);
	let placeId = num(raw.placeId);
	const googlePlaceId = str(raw.googlePlaceId) || null;
	const joinRaw = str(raw.joinMode);
	const joinMode = joinRaw === 'ask' ? 'ask' : joinRaw === 'open' ? 'open' : config.defaultJoinMode;
	if (!placeName || latitude == null || longitude == null) return json({ error: 'Pick where you are' }, { status: 400 });
	if (!activityIn && !projectId) return json({ error: 'Say what you are working on' }, { status: 400 });
	if (activityIn.length > 140) return json({ error: 'Say what you are working on (up to 140 characters)' }, { status: 400 });

	const [existing] = await db
		.select({ id: post.id, location: post.location, placeName: place.name, endsAt: post.endsAt, startTime: post.startTime, hours: post.hours })
		.from(post)
		.leftJoin(place, eq(post.placeId, place.id))
		.where(and(eq(post.userId, user.id), liveCondition))
		.orderBy(desc(post.startTime))
		.limit(1);
	if (existing) {
		return json(
			{
				error: 'You already have a live postup',
				code: 'already-live',
				live: {
					id: existing.id,
					placeName: existing.placeName || existing.location,
					endsAt: (existing.endsAt ?? new Date(existing.startTime.getTime() + existing.hours * 3600_000)).toISOString()
				}
			},
			{ status: 409 }
		);
	}

	if (!placeId && googlePlaceId) {
		placeId = await upsertGooglePlace({ googlePlaceId, name: placeName, latitude, longitude }, user.id);
	}

	let photoUrl: string | null = null;
	try {
		if (photo && typeof photo !== 'string' && photo.size > 0) {
			const blocked = await guardUpload(user.id);
			if (blocked) return blocked;
		}
		photoUrl = await saveImage(photo, 'postups');
	} catch (e) {
		return json({ error: (e as Error).message }, { status: 400 });
	}

	const now = new Date();
	const until = str(raw.until) || '2h';
	const hourMatch = /^(\d)h$/.exec(until);
	let hours = hourMatch ? Number(hourMatch[1]) : 0;
	let endsAt: Date;
	if (hours >= 1 && hours <= 4) endsAt = computeEndsAt(now, hours);
	else {
		const t = new Date(str(raw.untilAt));
		endsAt = Number.isFinite(t.getTime()) && t > now ? t : computeEndsAt(now, 2);
		hours = Math.max(1, Math.ceil((endsAt.getTime() - now.getTime()) / 3600e3));
	}

	let projName: string | null = null;
	if (projectId) {
		const [p] = await db.select({ name: project.name }).from(project).where(eq(project.id, projectId));
		projName = p?.name ?? null;
	}
	const activity = activityIn || `Working on ${projName ?? 'a project'}`;
	const emptyGeo = { neighborhood: null, locality: null, district: null };
	const geoGate = await rateLimit(event, 'location.geocode');
	const geo = geoGate.ok ? await reverseGeocode(latitude, longitude).catch(() => emptyGeo) : emptyGeo;
	const [row] = await db
		.insert(post)
		.values({
			userId: user.id,
			name: user.username,
			activity,
			location: placeName,
			latitude,
			longitude,
			hours,
			placeId,
			projectId,
			joinMode,
			photoUrl,
			startTime: now,
			endsAt,
			status: 'live',
			neighborhood: geo.neighborhood ?? null,
			locality: geo.locality ?? null,
			district: geo.district ?? null,
			sessionId: event.locals.session?.id
		})
		.returning();
	if (projectId) await db.update(project).set({ lastPostUpAt: now }).where(eq(project.id, projectId));
	alertActivity('postup', { userId: user.id, username: user.username, text: activity, path: `/postups/${row.id}` });
	return json({ postup: { id: row.id } }, { status: 201 });
};
