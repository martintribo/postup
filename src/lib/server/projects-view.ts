import { sql } from 'drizzle-orm';
import { query } from '$lib/server/db/rows';

import type { ProjectCover } from '$lib/contracts';
import { asCover, asMediaList, coverOf, firstImage } from '$lib/project-cover';
export { firstImage };

/** The flat `cover` / `coverAlt` pair the list DTOs carry. */
export function coverFields(c: ProjectCover | null): { cover: string | null; coverAlt: string | null } {
	return { cover: c?.url ?? null, coverAlt: c?.alt ?? null };
}
export function stripImages(md: string | null | undefined): string {
	return (md ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim();
}

export type ProjectCard = {
	id: number; name: string; type: string | null; short: string; cover: string | null; coverAlt: string | null;
	/** The cover with its size, plus the long description, for home's project cards. */
	pic: ProjectCover | null; description: string;
	owner: string | null; ownerAvatar: string | null; lastUpdate: string | null; lastAt: string | null;
	cafe: string | null; week: number;
	/** Miles to the project's latest cafe. Null when it has no cafe, or when `near` was not passed. */
	miles: number | null;
};

/** Projects grid (mockup #projects). filter: all | following | mine.
 *  Pass `near` to sort closest-first (projects with no cafe sort last). */
export async function listProjectCards(
	filter: 'all' | 'following' | 'mine',
	viewerId?: string | null,
	near?: { lat: number; lng: number }
): Promise<ProjectCard[]> {
	const where =
		filter === 'mine' && viewerId ? sql`and p.user_id = ${viewerId}`
		: filter === 'following' && viewerId ? sql`and exists (select 1 from follow f where f.follower_id = ${viewerId} and f.target_type = 'project' and f.target_id = p.id::text)`
		: filter === 'all' ? sql`` : sql`and false`;
	const miles = near
		? sql`, (select (3959 * acos(least(1::float8, cos(radians(${near.lat})) * cos(radians(pl.latitude)) * cos(radians(pl.longitude) - radians(${near.lng})) + sin(radians(${near.lat})) * sin(radians(pl.latitude)))))
			from post po join place pl on pl.id = po.place_id
			where po.project_id = p.id and pl.latitude is not null
			order by po.start_time desc limit 1) as miles`
		: sql``;
	const order = near ? sql`order by miles asc nulls last, touched desc` : sql`order by touched desc`;
	const rows = (await query<Record<string, any>>(sql`
		select p.id, p.name, p.type, p.short_description as short, p.description, p.cover_media as "coverMedia",
			(select ps.media from project_status ps where ps.project_id = p.id and jsonb_typeof(ps.media) = 'array' and jsonb_array_length(ps.media) > 0 order by ps.occurred_at desc limit 1) as "lastMedia",
			coalesce(u.display_name, u.username) as owner, u.avatar_url as "ownerAvatar",
			s.pitch as "lastPitch", s.title as "lastTitle", s.body as "lastBody", s.occurred_at as "lastAt",
			(select pl.name from post po left join place pl on pl.id = po.place_id where po.project_id = p.id order by po.start_time desc limit 1) as cafe,
			(select po.location from post po where po.project_id = p.id order by po.start_time desc limit 1) as "cafeText",
			(select count(*)::int from post po where po.project_id = p.id and po.start_time > now() - interval '7 days') as week,
			greatest(p.updated_at, coalesce(s.occurred_at, p.updated_at), coalesce(p.last_post_up_at, p.updated_at)) as touched
			${miles}
		from project p left join "user" u on u.id = p.user_id
		left join lateral (select pitch, title, body, occurred_at from project_status where project_id = p.id order by occurred_at desc limit 1) s on true
		where p.hidden = false and p.active = true ${where}
		${order} limit 60`));
	return [...rows].map((r) => {
		const pic = coverOf({ coverMedia: asCover(r.coverMedia), description: r.description }, [{ media: asMediaList(r.lastMedia) }, { body: r.lastBody }]);
		return {
		id: r.id, name: r.name, type: r.type, short: r.short, description: r.description ?? '',
		pic, ...coverFields(pic),
		owner: r.owner, ownerAvatar: r.ownerAvatar,
		lastUpdate: r.lastPitch || r.lastTitle || stripImages(r.lastBody) || null,
		lastAt: r.lastAt ? new Date(r.lastAt).toISOString() : null,
		cafe: r.cafe ?? r.cafeText ?? null, week: r.week ?? 0,
		miles: r.miles == null ? null : Number(r.miles)
		};
	});
}

/** "Yesterday", "Tue", "Oct 9". */
export function dayLabel(iso: string | null, now = new Date()): string {
	if (!iso) return '';
	const d = new Date(iso);
	const days = Math.floor((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5);
	if (days <= 0) return 'Today';
	if (days === 1) return 'Yesterday';
	if (days < 7) return d.toLocaleDateString('en-US', { weekday: 'short' });
	return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
