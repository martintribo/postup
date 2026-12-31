import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { RequestEvent } from '@sveltejs/kit';
import { rankTop } from '$lib/components/projects/rank';
import type { ProjectListPayload, ProjectPagePayload, ProjectUpdateFeedItem } from '$lib/projects/types';
import { db } from '$lib/server/db';
import { query } from '$lib/server/db/rows';
import { place, post, project, projectChange, projectStatus, user } from '$lib/server/db/schema';
import { getUserLocation } from '$lib/server/location';
import { hadPostup } from '$lib/server/place-history';
import { isFollowing } from '$lib/server/profile';
import { liveCondition } from '$lib/server/postups';
import { coverFields, dayLabel, firstImage, listProjectCards, stripImages } from '$lib/server/projects-view';
import { asCover, coverOf } from '$lib/project-cover';
import { updateCard } from '$lib/server/update-view';
import type { UpdateMedia } from '$lib/contracts';

type FeedRow = {
	id: number;
	pitch: string | null;
	title: string | null;
	body: string;
	media: UpdateMedia[] | string | null;
	article: string | null;
	at: Date | string;
	projectId: number;
	projectName: string;
	description: string;
	coverMedia: unknown;
	owner: string | null;
	followers: number;
	week: number;
};

/** Updates tab. Ranked by {@link rankTop}. Hidden projects stay out. */
export async function listProjectUpdates(now = Date.now()): Promise<ProjectUpdateFeedItem[]> {
	const rows = await query<FeedRow>(sql`
		select s.id, s.pitch, s.title, s.body, s.media, s.article, s.occurred_at as at,
			p.id as "projectId", p.name as "projectName", p.description, p.cover_media as "coverMedia",
			coalesce(u.display_name, u.username) as owner,
			(select count(*)::int from follow f where f.target_type = 'project' and f.target_id = p.id::text) as followers,
			(select count(*)::int from post po where po.project_id = p.id and po.start_time > now() - interval '7 days') as week
		from project_status s
		join project p on p.id = s.project_id
		left join "user" u on u.id = p.user_id
		where p.hidden = false and p.active = true
		order by s.occurred_at desc
		limit 80`);
	const ranked = rankTop(
		rows.map((r) => ({
			...r,
			at: new Date(r.at).getTime(),
			followers: Number(r.followers) || 0,
			week: Number(r.week) || 0
		})),
		now
	);
	return ranked.map((r) => {
		const iso = new Date(r.at).toISOString();
		const media = jsonList(r.media);
		const set = asCover(r.coverMedia);
		const card = updateCard({ ...r, at: new Date(r.at), media, projectDescription: r.description, projectCover: set }, new Date(now));
		const pitch = r.pitch || r.title || (card.text ? card.text.split('\n')[0].slice(0, 120) : '') || 'Update';
		return {
			id: r.id,
			projectId: r.projectId,
			projectName: r.projectName,
			pitch,
			owner: r.owner,
			when: dayLabel(iso, new Date(now)),
			followers: r.followers,
			cover: set?.url ?? firstImage(r.description),
			image: card.media.find((m) => m.kind === 'image')?.url ?? card.media.find((m) => m.poster)?.poster ?? firstImage(r.description),
			at: iso,
			card
		};
	});
}

export async function getProjectList(
	filter: 'all' | 'following' | 'mine',
	viewerId: string | null,
	near?: { lat: number; lng: number }
): Promise<ProjectListPayload> {
	// The list page needs neither the long description nor the cover's size.
	const cards = (await listProjectCards(filter, viewerId, near)).map((c) => {
		const card: Partial<typeof c> & { when: string } = { ...c, when: dayLabel(c.lastAt) };
		delete card.description;
		delete card.pic;
		return card as Omit<typeof c, 'description' | 'pic'> & { when: string };
	});
	const updates = await listProjectUpdates();
	let pending = 0;
	if (viewerId) {
		const [row] = await query<{ n: number }>(sql`
			select count(*)::int as n from project_change where user_id = ${viewerId} and status = 'pending'`);
		pending = row?.n ?? 0;
	}
	return { cards, updates, pending };
}

export async function getProjectPage(id: number, viewerId: string | null): Promise<ProjectPagePayload | null> {
	const [p] = await db
		.select({
			id: project.id,
			name: project.name,
			type: project.type,
			short: project.shortDescription,
			description: project.description,
			coverMedia: project.coverMedia,
			hidden: project.hidden,
			userId: project.userId,
			owner: sql<string | null>`coalesce(${user.displayName}, ${user.username})`,
			ownerUsername: user.username,
			ownerAvatar: user.avatarUrl
		})
		.from(project)
		.leftJoin(user, eq(project.userId, user.id))
		.where(eq(project.id, id));
	if (!p || p.hidden) return null;
	const updates = await db
		.select({
			id: projectStatus.id,
			pitch: projectStatus.pitch,
			title: projectStatus.title,
			body: projectStatus.body,
			media: projectStatus.media,
			article: projectStatus.article,
			at: projectStatus.occurredAt,
			placeId: sql<number | null>`(select po.place_id from post po where po.project_id = ${id} and po.start_time <= ${projectStatus.occurredAt} + interval '6 hours' and coalesce(po.ends_at, po.start_time + (po.hours || ' hours')::interval) >= ${projectStatus.occurredAt} - interval '1 hour' order by po.start_time desc limit 1)`,
			placeName: sql<string | null>`(select coalesce(pl.name, po.location) from post po left join place pl on pl.id = po.place_id where po.project_id = ${id} and po.start_time <= ${projectStatus.occurredAt} + interval '6 hours' and coalesce(po.ends_at, po.start_time + (po.hours || ' hours')::interval) >= ${projectStatus.occurredAt} - interval '1 hour' order by po.start_time desc limit 1)`
		})
		.from(projectStatus)
		.where(eq(projectStatus.projectId, id))
		.orderBy(desc(projectStatus.occurredAt))
		.limit(30);
	const live = await db
		.select({
			id: post.id,
			who: sql<string>`coalesce(${user.displayName}, ${user.username}, ${post.name})`,
			avatarUrl: user.avatarUrl,
			cafe: sql<string>`coalesce(${place.name}, ${post.location})`,
			placeId: post.placeId,
			endsAt: post.endsAt,
			startTime: post.startTime,
			hours: post.hours
		})
		.from(post)
		.leftJoin(user, eq(post.userId, user.id))
		.leftJoin(place, eq(post.placeId, place.id))
		.where(and(eq(post.projectId, id), liveCondition))
		.orderBy(desc(post.startTime));
	const [counts] = await query<{ total: number; week: number; who: string[] | null; weekCafe: string | null }>(sql`
		select count(*)::int as total,
			count(*) filter (where start_time > now() - interval '7 days')::int as week,
			(array_agg(distinct coalesce(u.display_name, u.username, po.name)) filter (where po.start_time > now() - interval '7 days'))[1:3] as who,
			(select coalesce(pl.name, p2.location) from post p2 left join place pl on pl.id = p2.place_id where p2.project_id = ${id} and p2.start_time > now() - interval '7 days' group by 1 order by count(*) desc limit 1) as "weekCafe"
		from post po left join "user" u on u.id = po.user_id where po.project_id = ${id}`);
	const end = (r: (typeof live)[number]) => r.endsAt ?? new Date(r.startTime.getTime() + r.hours * 3600e3);
	return {
		project: {
			id: p.id,
			name: p.name,
			type: p.type,
			short: p.short,
			about: stripImages(p.description) || p.short,
			...coverFields(coverOf({ coverMedia: asCover(p.coverMedia), description: p.description }, updates)),
			coverMedia: asCover(p.coverMedia),
			// The edit screen needs the text as stored; only the owner gets it.
			...(viewerId && viewerId === p.userId ? { description: p.description } : {}),
			owner: p.owner,
			ownerUsername: p.ownerUsername,
			ownerAvatar: p.ownerAvatar
		},
		isOwner: !!viewerId && viewerId === p.userId,
		signedIn: !!viewerId,
		following: viewerId ? await isFollowing(viewerId, 'project', String(id)) : false,
		stats: { total: counts?.total ?? 0, week: counts?.week ?? 0, who: counts?.who ?? [], weekCafe: counts?.weekCafe ?? null },
		live: live.map((r) => ({ id: r.id, who: r.who, avatarUrl: r.avatarUrl, cafe: r.cafe, placeId: r.placeId, endsAt: end(r).toISOString() })),
		liveId: live[0]?.id ?? null,
		updates: updates.map((u) => {
			const card = updateCard({ ...u, projectId: p.id, projectName: p.name, projectDescription: p.description, projectCover: p.coverMedia });
			return {
				id: u.id,
				pitch: u.pitch,
				title: u.title,
				body: stripImages(u.body),
				image: card.media.find((m) => m.kind === 'image')?.url ?? null,
				at: u.at.toISOString(),
				when: dayLabel(u.at.toISOString()),
				placeName: u.placeName,
				placeId: u.placeId,
				card
			};
		})
	};
}

export async function nearbyPlaces(event: RequestEvent) {
	const { location } = await getUserLocation(event);
	const lat = location.latitude;
	const lng = location.longitude;
	const dist = sql<number>`(3959 * acos(least(1, cos(radians(${lat})) * cos(radians(pl.latitude)) * cos(radians(pl.longitude) - radians(${lng})) + sin(radians(${lat})) * sin(radians(pl.latitude)))))`;
	const places = await query<{ id: number; name: string; mi: number }>(sql`
		select pl.id, pl.name, ${dist} as mi
		from place pl
		where ${hadPostup(sql`pl.id`)}
		order by mi asc
		limit 8`);
	return places.map((p) => ({ id: p.id, name: p.name }));
}

/** Agent review board: visible projects, their updates, and the viewer's pending changes. */
export async function getProjectBoard(viewerId: string | null) {
	const projects = await db.select().from(project).where(eq(project.hidden, false)).orderBy(desc(project.createdAt));
	const statusesByProject = new Map<number, (typeof projectStatus.$inferSelect)[]>();
	if (projects.length > 0) {
		const rows = await db
			.select()
			.from(projectStatus)
			.where(inArray(projectStatus.projectId, projects.map((p) => p.id)))
			.orderBy(desc(projectStatus.occurredAt));
		for (const row of rows) {
			const list = statusesByProject.get(row.projectId) ?? [];
			list.push(row);
			statusesByProject.set(row.projectId, list);
		}
	}
	const pendingChanges = viewerId
		? await db
				.select()
				.from(projectChange)
				.where(and(eq(projectChange.userId, viewerId), eq(projectChange.status, 'pending')))
				.orderBy(desc(projectChange.createdAt))
		: [];
	return {
		projects: projects.map((p) => ({
			...p,
			createdAt: p.createdAt.toISOString(),
			updatedAt: p.updatedAt.toISOString(),
			lastPostUpAt: p.lastPostUpAt?.toISOString() ?? null,
			statuses: (statusesByProject.get(p.id) ?? []).map((s) => ({
				...s,
				occurredAt: s.occurredAt.toISOString(),
				createdAt: s.createdAt.toISOString()
			}))
		})),
		pendingChanges: pendingChanges.map((c) => ({
			...c,
			createdAt: c.createdAt.toISOString(),
			reviewedAt: c.reviewedAt?.toISOString() ?? null
		}))
	};
}

/** jsonb from a raw query: postgres-js returns an array, neon-http may return text. */
function jsonList(v: UpdateMedia[] | string | null): UpdateMedia[] | null {
	if (!v) return null;
	if (Array.isArray(v)) return v;
	try {
		const parsed = JSON.parse(v);
		return Array.isArray(parsed) ? parsed : null;
	} catch {
		return null;
	}
}
