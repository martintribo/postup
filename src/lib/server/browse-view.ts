import { error } from '@sveltejs/kit';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { RequestEvent } from '@sveltejs/kit';
import { config } from '$lib/config';
import { db } from '$lib/server/db';
import { query } from '$lib/server/db/rows';
import { place, post, project, user } from '$lib/server/db/schema';
import { getNearbyFeed } from '$lib/server/feed';
import { getUserLocation } from '$lib/server/location';
import { liveCondition } from '$lib/server/postups';
import { sanitizePosts } from '$lib/server/privacy';
import { dayLabel, firstImage, listProjectCards, stripImages, type ProjectCard } from '$lib/server/projects-view';
import { updateCard } from '$lib/server/update-view';
import { asCover, asMediaList } from '$lib/project-cover';
import { hadPostup } from '$lib/server/place-history';
import { RECENT_DAYS, RECENT_MILES } from '$lib/server/recent';
import { blockedSet } from '$lib/server/safety';
import type { CafePayload, CafePickPayload, HomePayload, HomeProject, HomeUpdate, NearbyPayload, NearbyPlace, PlaceInput } from '$lib/contracts';

const LIVE_RADIUS_MI = 200;

/** Missing lat/lng must stay missing. Number(null) is 0, which is a real coordinate. */
function queryCoord(value: string | null): number {
	if (value == null || value.trim() === '') return Number.NaN;
	return Number(value);
}

function milesSql(lat: number, lng: number, latCol = sql`pl.latitude`, lngCol = sql`pl.longitude`) {
	return sql`(3959 * acos(least(1, cos(radians(${lat})) * cos(radians(${latCol})) * cos(radians(${lngCol}) - radians(${lng})) + sin(radians(${lat})) * sin(radians(${latCol})))))`;
}

function distLabel(miles: number | null): string {
	if (miles == null || Number.isNaN(miles)) return '';
	if (miles < 0.1) return 'here';
	return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

function updateRow(c: { id: number; name: string; owner: string | null; lastUpdate: string | null; lastAt: string | null; cafe: string | null; miles: number | null }, areaName: string): HomeUpdate {
	const where = [c.cafe, distLabel(c.miles)].filter(Boolean).join(' · ');
	const meta = [c.name, c.owner, dayLabel(c.lastAt), where || areaName].filter(Boolean).join(' · ');
	return { id: c.id, pitch: c.lastUpdate || c.name, meta, href: `/projects/${c.id}` };
}

/** Home's project rows: cover and description, then the project's newest updates as tweet cards (up to `perRow`). */
async function homeProjects(cards: ProjectCard[], areaName: string, perRow = 6): Promise<HomeProject[]> {
	if (!cards.length) return [];
	const ids = cards.map((c) => c.id);
	const rows = await query<{ id: number; projectId: number; pitch: string | null; title: string | null; body: string; media: unknown; article: string | null; at: Date | string; total: number | string }>(sql`
		select id, "projectId", pitch, title, body, media, article, at, total from (
			select s.id, s.project_id as "projectId", s.pitch, s.title, s.body, s.media, s.article, s.occurred_at as at,
				row_number() over (partition by s.project_id order by s.occurred_at desc) as n,
				count(*) over (partition by s.project_id) as total
			from project_status s where s.project_id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})
		) r where n <= ${perRow} order by at desc`);
	return cards.map((c) => {
		const where = [c.cafe, distLabel(c.miles)].filter(Boolean).join(' · ');
		return {
			id: c.id,
			name: c.name,
			type: c.type,
			short: c.short,
			about: stripImages(c.description),
			cover: c.pic,
			owner: c.owner,
			ownerAvatar: c.ownerAvatar,
			meta: [c.owner, where || areaName].filter(Boolean).join(' · '),
			updateCount: Number([...rows].find((r) => r.projectId === c.id)?.total ?? 0),
			cards: [...rows]
				.filter((r) => r.projectId === c.id)
				.map((r) => updateCard({ ...r, media: asMediaList(r.media), projectName: c.name, projectDescription: c.description, projectCover: c.pic }))
		};
	});
}

async function weekCafes(lat: number, lng: number, limit: number) {
	const dist = milesSql(lat, lng);
	const rows = await query<{ id: number; name: string; latitude: number; longitude: number; n: number; who: string[] | null }>(sql`
		select pl.id, pl.name, pl.latitude, pl.longitude, count(*)::int as n,
			(array_agg(coalesce(u.display_name, u.username, p.name) order by p.start_time desc))[1:3] as who
		from post p
		join place pl on pl.id = p.place_id
		left join "user" u on u.id = p.user_id
		where p.start_time > now() - interval '${sql.raw(String(RECENT_DAYS))} days'
			and p.join_mode <> 'ask' and p.status <> 'cancelled' and ${dist} <= ${RECENT_MILES}
		group by pl.id, pl.name, pl.latitude, pl.longitude
		order by n desc
		limit ${limit}`);
	return [...rows].map((r) => ({ id: r.id, name: r.name, n: r.n, who: r.who ?? [], latitude: Number(r.latitude), longitude: Number(r.longitude) }));
}

export async function loadHome(event: RequestEvent): Promise<HomePayload> {
	const located = await getUserLocation(event);
	const qlat = queryCoord(event.url.searchParams.get('lat'));
	const qlng = queryCoord(event.url.searchParams.get('lng'));
	const location = Number.isFinite(qlat) && Number.isFinite(qlng) ? { ...located.location, latitude: qlat, longitude: qlng } : located.location;
	const locationSource = Number.isFinite(qlat) && Number.isFinite(qlng) ? 'precise' : located.source;
	const { latitude: lat, longitude: lng } = location;
	const viewerId = event.locals.user?.id;
	const areaName = location.city || (locationSource === 'precise' ? 'Near you' : config.launchArea.name);
	const dist = milesSql(lat, lng, sql`${post.latitude}`, sql`${post.longitude}`);

	// These reads do not depend on each other. On Vercel each one is an HTTP round trip to Neon,
	// so they run together instead of one after another.
	const [liveRows, ownRows, blocked, feed, cardsAll, week] = await Promise.all([
		db
			.select()
			.from(post)
			.where(and(liveCondition, sql`${dist} <= ${LIVE_RADIUS_MI}`))
			.orderBy(desc(post.createdAt)),
		// A live postup outside this center still belongs on Home. The empty screen must not hide it.
		viewerId
			? db
					.select()
					.from(post)
					.where(and(eq(post.userId, viewerId), liveCondition))
					.orderBy(desc(post.startTime))
					.limit(1)
			: Promise.resolve([]),
		blockedSet(viewerId),
		getNearbyFeed(lat, lng, 30, viewerId),
		listProjectCards('all', viewerId, { lat, lng }),
		weekCafes(lat, lng, 5)
	]);
	let rows = liveRows;
	const ownLive: (typeof rows)[number] | undefined = ownRows[0];
	if (ownLive && !rows.some((row) => row.id === ownLive.id)) rows = [...rows, ownLive];
	const safe = await sanitizePosts(rows.filter((r) => !r.userId || !blocked.has(r.userId)), viewerId);

	const ids = [...new Set(safe.map((p) => p.userId).filter((x): x is string => !!x))];
	const projIds = [...new Set(safe.map((p) => p.projectId).filter((x): x is number => !!x))];
	const [peopleRows, projectRows] = await Promise.all([
		ids.length
			? db.select({ id: user.id, displayName: user.displayName, username: user.username, avatarUrl: user.avatarUrl }).from(user).where(inArray(user.id, ids))
			: Promise.resolve([]),
		projIds.length ? db.select({ id: project.id, name: project.name }).from(project).where(inArray(project.id, projIds)) : Promise.resolve([])
	]);
	const people: Record<string, { name: string; avatarUrl: string | null }> = Object.fromEntries(
		peopleRows.map((u) => [u.id, { name: u.displayName || u.username, avatarUrl: u.avatarUrl }])
	);
	const projectName: Record<number, string> = Object.fromEntries(projectRows.map((r) => [r.id, r.name]));

	const live = safe.map((p) => {
		const who = (p.userId && people[p.userId]) || { name: p.name, avatarUrl: null as string | null };
		const end = p.endsAt ?? new Date(p.startTime.getTime() + p.hours * 3600e3);
		return {
			id: p.id,
			name: who.name,
			avatarUrl: who.avatarUrl,
			cafe: p.location,
			placeId: p.placeId,
			project: p.projectId ? projectName[p.projectId] ?? null : null,
			projectId: p.projectId,
			endsAt: end.toISOString()
		};
	});
	const pins = safe.map((p) => ({
		id: p.id,
		name: p.name,
		activity: p.activity,
		location: p.location,
		latitude: p.latitude,
		longitude: p.longitude,
		startTime: p.startTime.toISOString(),
		hours: p.hours,
		cafeHidden: p.cafeHidden
	}));

	const lately = feed.items.flatMap((i) => {
		if (i.kind !== 'postup' || i.live) return [];
		return [{
			id: i.id,
			who: i.who,
			username: i.username,
			avatarUrl: i.avatarUrl,
			cafe: i.cafe,
			placeId: i.placeId,
			projectName: i.projectName,
			projectId: i.projectId,
			joined: i.joined.length,
			photo: i.photo,
			when: dayLabel(i.at)
		}];
	});

	const cards = cardsAll.slice(0, 3);
	const updates = cards.map((c) => updateRow(c, areaName));
	const projects = await homeProjects(cardsAll.slice(0, 8), areaName);
	return {
		areaName,
		location: { latitude: lat, longitude: lng, city: location.city, country: location.country },
		locationSource,
		live,
		lately,
		updates,
		projects,
		week,
		myLive: ownLive ? { id: ownLive.id, activity: ownLive.activity } : null,
		pins
	};
}

export async function loadNearby(event: RequestEvent): Promise<NearbyPayload> {
	const { location } = await getUserLocation(event);
	const { latitude: lat, longitude: lng } = location;
	const area = location.city || config.launchArea.name;
	const feed = await getNearbyFeed(lat, lng, 30, event.locals.user?.id);
	const anyLive = feed.items.some((i) => i.kind === 'postup' && i.live);
	const cards = anyLive ? [] : (await listProjectCards('all', event.locals.user?.id, { lat, lng })).slice(0, 12);
	const week = (await weekCafes(lat, lng, 3)).map(({ id, name, n, who }) => ({ id, name, n, who }));
	const items = feed.items.map((i) => ({ ...i, when: i.kind === 'postup' && i.live ? 'Now' : dayLabel(i.at) }));
	return {
		title: 'Nearby',
		items,
		weekCount: feed.weekCount,
		anyLive,
		projects: cards.map((c) => updateRow(c, area)),
		projectCards: await homeProjects(cards.slice(0, 6), area),
		week,
		area
	};
}

export async function loadCafe(event: RequestEvent, id: number): Promise<CafePayload> {
	if (!Number.isFinite(id)) error(404, 'Place not found');
	const [placeData] = await db.select().from(place).where(eq(place.id, id));
	if (!placeData) error(404, 'Place not found');

	const activePostsRaw = await db.select().from(post).where(and(eq(post.placeId, id), liveCondition)).orderBy(desc(post.createdAt));
	const activePosts = (await sanitizePosts(activePostsRaw, event.locals.user?.id)).filter((p) => !p.cafeHidden);
	const ids = [...new Set(activePosts.map((p) => p.userId).filter((x): x is string => !!x))];
	const names = ids.length
		? Object.fromEntries((await db.select({ id: user.id, n: sql<string>`coalesce(${user.displayName}, ${user.username})`, a: user.avatarUrl }).from(user).where(inArray(user.id, ids))).map((u) => [u.id, u]))
		: {};
	const projIds = [...new Set(activePosts.map((p) => p.projectId).filter((x): x is number => !!x))];
	const projNames = projIds.length ? Object.fromEntries((await db.select({ id: project.id, name: project.name }).from(project).where(inArray(project.id, projIds))).map((r) => [r.id, r.name])) : {};
	const hereNow = activePosts.map((p) => ({
		id: p.id,
		who: (p.userId && names[p.userId]?.n) || p.name,
		avatarUrl: (p.userId && names[p.userId]?.a) || null,
		project: p.projectId ? projNames[p.projectId] ?? null : null,
		projectId: p.projectId,
		cafe: placeData.name,
		endsAt: (p.endsAt ?? new Date(p.startTime.getTime() + p.hours * 3600e3)).toISOString(),
		ask: p.joinMode === 'ask'
	}));
	const [wk] = await query<{ n: number; who: string[] | null; regular: string | null; regularId: number | null }>(sql`select count(*)::int as n, (array_agg(coalesce(u.display_name, u.username, p.name) order by p.start_time desc))[1:3] as who,
		(select pr.name from post p2 join project pr on pr.id = p2.project_id where p2.place_id = ${id} and p2.start_time > now() - interval '30 days' group by pr.name order by count(*) desc limit 1) as regular,
		(select p2.project_id from post p2 where p2.place_id = ${id} and p2.project_id is not null and p2.start_time > now() - interval '30 days' group by p2.project_id order by count(*) desc limit 1) as "regularId"
		from post p left join "user" u on u.id = p.user_id where p.place_id = ${id} and p.start_time > now() - interval '${sql.raw(String(RECENT_DAYS))} days' and p.join_mode <> 'ask'`);

	const { location } = await getUserLocation(event);
	const R = Math.PI / 180;
	const miles = 3959 * Math.acos(Math.min(1, Math.cos(location.latitude * R) * Math.cos(placeData.latitude * R) * Math.cos((placeData.longitude - location.longitude) * R) + Math.sin(location.latitude * R) * Math.sin(placeData.latitude * R)));
	// A postup photo first, else the cover of a project worked on here.
	const [ph] = await query<{ photo_url: string | null; description: string | null; cover: unknown; who: string | null }>(sql`select p2.photo_url, pr.description, pr.cover_media as cover, coalesce(u.display_name, u.username) as who from post p2 left join project pr on pr.id = p2.project_id and pr.hidden = false left join "user" u on u.id = p2.user_id
		where p2.place_id = ${id} and (p2.photo_url is not null or pr.cover_media is not null or pr.description like '%![%') order by (p2.photo_url is not null) desc, p2.start_time desc limit 1`);
	const src = ph ? (ph.photo_url ?? asCover(ph.cover)?.url ?? firstImage(ph.description ?? '')) : null;
	return {
		title: placeData.name,
		miles,
		photo: src ? { src, who: ph?.who ?? null } : null,
		hereNow,
		week: { n: wk?.n ?? 0, who: wk?.who ?? [], regular: wk?.regular ?? null, regularId: wk?.regularId ?? null },
		place: {
			id: placeData.id,
			name: placeData.name,
			address: placeData.address,
			latitude: placeData.latitude,
			longitude: placeData.longitude,
			googlePlaceId: placeData.googlePlaceId
		}
	};
}

export async function loadCafePicks(event: RequestEvent): Promise<CafePickPayload> {
	const { location } = await getUserLocation(event);
	const q = (event.url.searchParams.get('q') || '').trim();
	const dist = milesSql(location.latitude, location.longitude);
	const rows = await query<{ id: number; name: string; address: string; miles: number; live: number }>(sql`
		select pl.id, pl.name, pl.address, ${dist} as miles,
			(select count(*)::int from post p
				where p.place_id = pl.id and p.status = 'live'
					and coalesce(p.ends_at, p.start_time + (p.hours || ' hours')::interval) > now()) as live
		from place pl
		where (${q} = '' or pl.name ilike ${'%' + q + '%'})
			and ${hadPostup(sql`pl.id`)}
		order by miles asc
		limit 30`);
	return {
		area: location.city || config.launchArea.name,
		places: [...rows].map((r) => ({ id: r.id, name: r.name, address: r.address, miles: Number(r.miles), live: r.live }))
	};
}

/**
 * The post sheet's own cafe search: every place we have, by name or address, nearest first.
 * Unlike Nearby (M1055), it includes cafes that have never had a postup, because the person typed
 * the name and picks the cafe themselves. It keeps posting possible with no Google key.
 */
export async function searchPlaces(q: string, lat: number, lng: number): Promise<NearbyPlace[]> {
	const term = q.trim().slice(0, 60);
	if (term.length < 2) return [];
	const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
	const dist = milesSql(lat, lng);
	const rows = await query<{ id: number; name: string; address: string; latitude: number; longitude: number; google_place_id: string | null }>(sql`
		select pl.id, pl.name, pl.address, pl.latitude, pl.longitude, pl.google_place_id
		from place pl
		where pl.name ilike ${like} or pl.address ilike ${like}
		order by ${dist} asc
		limit 20`);
	return rows.map((r) => ({ id: r.id, name: r.name, address: r.address, latitude: r.latitude, longitude: r.longitude, googlePlaceId: r.google_place_id }));
}

export async function createPlace(event: RequestEvent, input: PlaceInput): Promise<{ id: number }> {
	const name = input.name?.trim();
	const address = input.address?.trim();
	if (!name || !address || !Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) {
		error(400, 'Name, address, and coordinates are required');
	}
	if (input.googlePlaceId) {
		const [existing] = await db.select({ id: place.id }).from(place).where(eq(place.googlePlaceId, input.googlePlaceId));
		if (existing) return { id: existing.id };
	}
	if (input.mapboxId) {
		const [existing] = await db.select({ id: place.id }).from(place).where(eq(place.mapboxId, input.mapboxId));
		if (existing) return { id: existing.id };
	}
	const [created] = await db
		.insert(place)
		.values({
			name,
			address,
			latitude: input.latitude,
			longitude: input.longitude,
			mapboxId: input.mapboxId || null,
			googlePlaceId: input.googlePlaceId || null,
			category: input.category || 'cafe',
			sessionId: event.locals.anonymousSessionId,
			createdBy: event.locals.user?.id ?? null
		})
		.returning();
	if (!created) error(500, 'Could not save that cafe');
	return { id: created.id };
}
