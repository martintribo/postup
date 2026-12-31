import { config } from '$lib/config';
import { blockedSet } from '$lib/server/safety';
import { RECENT_DAYS, RECENT_MILES } from '$lib/server/recent';
import { sql, and, eq, desc, gt, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { post, place, project, projectStatus, user, joinRequest } from '$lib/server/db/schema';
import { firstImage, stripImages } from '$lib/server/projects-view';
import { updateCard } from '$lib/server/update-view';
import type { UpdateCardView } from '$lib/contracts';

export type FeedItem =
	| { kind: 'postup'; id: number; at: string; who: string; username: string | null; avatarUrl: string | null; activity: string; cafe: string; placeId: number | null; projectName: string | null; projectId: number | null; live: boolean; miles: number | null; photo: string | null; joined: string[] }
	| { kind: 'update'; id: number; at: string; projectId: number; projectName: string; pitch: string | null; title: string | null; body: string; who: string | null; username: string | null; avatarUrl: string | null; photo: string | null; card?: UpdateCardView };

/** Recent nearby activity for the Nearby feed (shown when nobody nearby is live). */
export async function getNearbyFeed(lat: number, lng: number, limit = 30, viewerId?: string | null): Promise<{ items: FeedItem[]; weekCount: number }> {
	const since = sql`now() - interval '${sql.raw(String(RECENT_DAYS))} days'`;
	const dist = sql`(3959 * acos(least(1, cos(radians(${lat})) * cos(radians(${post.latitude})) * cos(radians(${post.longitude}) - radians(${lng})) + sin(radians(${lat})) * sin(radians(${post.latitude})))))`;
	const posts = await db
		.select({
			id: post.id,
			at: post.startTime,
			name: post.name,
			displayName: user.displayName,
			username: user.username,
			avatarUrl: user.avatarUrl,
			miles: sql<number>`${dist}`,
			projectDesc: project.description,
			projectCover: project.coverMedia,
			photoUrl: post.photoUrl,
			activity: post.activity,
			location: post.location,
			placeName: place.name,
			placeId: post.placeId,
			projectId: post.projectId,
			projectName: project.name,
			projectHidden: project.hidden,
			joinMode: post.joinMode,
			userId: post.userId,
			neighborhood: post.neighborhood,
			live: sql<boolean>`${post.status} = 'live' AND coalesce(${post.endsAt}, ${post.startTime} + (${post.hours} || ' hours')::interval) > now()`
		})
		.from(post)
		.leftJoin(user, eq(post.userId, user.id))
		.leftJoin(place, eq(post.placeId, place.id))
		.leftJoin(project, eq(post.projectId, project.id))
		.where(and(sql`${post.startTime} > ${since}`, sql`${post.status} <> 'cancelled'`, sql`${dist} <= ${RECENT_MILES}`))
		.orderBy(desc(post.startTime))
		.limit(limit);

	const projectIds = [...new Set(posts.map((p) => p.projectId).filter((x): x is number => !!x))];
	const updates = await db
		.select({ id: projectStatus.id, at: projectStatus.occurredAt, projectId: project.id, projectName: project.name, pitch: projectStatus.pitch, title: projectStatus.title, body: projectStatus.body, media: projectStatus.media, article: projectStatus.article, projectDesc: project.description, projectCover: project.coverMedia, who: user.displayName, username: user.username, avatarUrl: user.avatarUrl })
		.from(projectStatus)
		.innerJoin(project, eq(projectStatus.projectId, project.id))
		.leftJoin(user, eq(project.userId, user.id))
		.where(
			and(
				eq(project.hidden, false),
				gt(projectStatus.occurredAt, sql`${since}`),
				// Nearby = projects someone posted up for nearby; with no local projects yet, show recent public updates.
				projectIds.length ? inArray(project.id, projectIds) : sql`true`
			)
		)
		.orderBy(desc(projectStatus.occurredAt))
		.limit(limit);

	// "N joined": approved joiners per postup (names for the avatar stack).
	const postIds = posts.map((p) => p.id);
	const joins = postIds.length
		? await db.select({ postId: joinRequest.postId, name: sql<string>`coalesce(${user.displayName}, ${user.username})` }).from(joinRequest).innerJoin(user, eq(joinRequest.userId, user.id)).where(and(inArray(joinRequest.postId, postIds), eq(joinRequest.status, 'approved')))
		: [];
	const joinedBy = new Map<number, string[]>();
	for (const j of joins) joinedBy.set(j.postId, [...(joinedBy.get(j.postId) ?? []), j.name]);

	// D2: ask-to-join postups don't reveal the cafe before approval.
	const hide = (p: { joinMode: string }) => config.askHidesCafe && p.joinMode === 'ask';
	const blocked = await blockedSet(viewerId);
	const items: FeedItem[] = [
		...posts.filter((p) => !p.userId || !blocked.has(p.userId)).map((p) => ({
			kind: 'postup' as const,
			id: p.id,
			at: p.at.toISOString(),
			who: p.displayName || p.name,
			username: p.username,
			avatarUrl: p.avatarUrl,
			miles: p.miles == null ? null : Number(p.miles),
			// Feed photos come from users and projects only (never Google).
			photo: p.photoUrl ?? (p.projectHidden ? null : (p.projectCover?.url ?? firstImage(p.projectDesc))),
			joined: joinedBy.get(p.id) ?? [],
			activity: p.activity,
			cafe: hide(p) ? `a cafe in ${p.neighborhood || 'the area'}` : p.placeName || p.location,
			placeId: hide(p) ? null : p.placeId,
			projectName: p.projectHidden ? null : p.projectName,
			projectId: p.projectHidden ? null : p.projectId,
			live: !!p.live
		})),
		...updates.map((u) => {
			const card = updateCard({ ...u, projectDescription: u.projectDesc, projectCover: u.projectCover });
			return { kind: 'update' as const, id: u.id, at: u.at.toISOString(), projectId: u.projectId, projectName: u.projectName, pitch: u.pitch, title: u.title, body: stripImages(u.body) || u.body, who: u.who || u.username, username: u.username, avatarUrl: u.avatarUrl, photo: card.media.find((m) => m.kind === 'image')?.url ?? u.projectCover?.url ?? firstImage(u.projectDesc), card };
		})
	].sort((a, b) => b.at.localeCompare(a.at));

	// Postups always stay (already capped at `limit`); updates only fill the slots left, so a burst
	// of project updates (an agent backfill) can't push this week's postups off the feed.
	const postups = items.filter((i) => i.kind === 'postup').length;
	let room = Math.max(0, limit - postups);
	const kept = items.filter((i) => i.kind === 'postup' || room-- > 0);
	return { items: kept, weekCount: posts.length };
}

export function relTime(iso: string, now = Date.now()): string {
	const m = Math.round((now - new Date(iso).getTime()) / 60000);
	if (m < 60) return `${Math.max(m, 1)}m ago`;
	const h = Math.round(m / 60);
	if (h < 24) return h < 6 ? `${h}h ago` : 'earlier today';
	const d = Math.round(h / 24);
	return d === 1 ? 'yesterday' : `${d} days ago`;
}
