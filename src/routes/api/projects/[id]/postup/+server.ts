import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { place, post, project } from '$lib/server/db/schema';
import { reverseGeocode } from '$lib/server/location';
import { rateLimit } from '$lib/server/rate-limit';
import { nearbyPlaces } from '$lib/server/project-page';
import { computeEndsAt } from '$lib/server/postups';
import { alertActivity } from '$lib/server/alerts';

async function loadProject(id: number) {
	if (!Number.isInteger(id) || id <= 0) return null;
	const [row] = await db
		.select({ id: project.id, name: project.name, hidden: project.hidden })
		.from(project)
		.where(eq(project.id, id));
	if (!row || row.hidden) return null;
	return row;
}

export const GET: RequestHandler = async (event) => {
	const row = await loadProject(Number(event.params.id));
	if (!row) return json({ error: 'Project not found' }, { status: 404 });
	const places = await nearbyPlaces(event);
	return json({ project: { id: row.id, name: row.name }, places });
};

/** Post up tied to this project. "Earlier" is recorded as already ended. */
export const POST: RequestHandler = async (event) => {
	const user = event.locals.user;
	if (!user) return json({ error: 'Sign in to post up' }, { status: 401 });
	const { requireSso } = await import('$lib/server/sso');
	const denied = await requireSso(user.id);
	if (denied) return denied;
	const row = await loadProject(Number(event.params.id));
	if (!row) return json({ error: 'Project not found' }, { status: 404 });

	const body = await event.request.json().catch(() => null);
	if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
	const placeId = Number((body as { placeId?: unknown }).placeId);
	const when = (body as { when?: unknown }).when === 'earlier' ? 'earlier' : 'now';
	const until = String((body as { until?: unknown }).until ?? '2h');
	if (!Number.isInteger(placeId) || placeId <= 0) return json({ error: 'Pick where you are' }, { status: 400 });

	const [cafe] = await db
		.select({ id: place.id, name: place.name, latitude: place.latitude, longitude: place.longitude })
		.from(place)
		.where(eq(place.id, placeId));
	if (!cafe) return json({ error: 'Pick where you are' }, { status: 400 });

	const now = new Date();
	const hours = Number(/^(\d)h$/.exec(until)?.[1] ?? 2);
	const earlier = when === 'earlier';
	const start = earlier ? new Date(now.getTime() - hours * 3600e3) : now;
	const endsAt = earlier ? now : computeEndsAt(now, hours);
	const emptyGeo = { neighborhood: null, locality: null, district: null };
	const geoGate = await rateLimit(event, 'location.geocode');
	const geo = geoGate.ok
		? await reverseGeocode(cafe.latitude, cafe.longitude).catch(() => emptyGeo)
		: emptyGeo;
	const [created] = await db
		.insert(post)
		.values({
			userId: user.id,
			name: user.username,
			activity: `Working on ${row.name}`,
			location: cafe.name,
			latitude: cafe.latitude,
			longitude: cafe.longitude,
			hours,
			placeId: cafe.id,
			projectId: row.id,
			joinMode: 'open',
			startTime: start,
			endsAt,
			status: earlier ? 'ended' : 'live',
			neighborhood: geo.neighborhood ?? null,
			locality: geo.locality ?? null,
			district: geo.district ?? null,
			sessionId: event.locals.session?.id
		})
		.returning();
	await db.update(project).set({ lastPostUpAt: now }).where(eq(project.id, row.id));
	alertActivity('postup', { userId: user.id, username: user.username, text: created.activity, path: `/postups/${created.id}` });
	return json({ post: { id: created.id }, earlier }, { status: 201 });
};
