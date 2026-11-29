import type { PostupPage } from '$lib/contracts';

export type InviteView = {
	id: number;
	kind: 'live' | 'ended' | 'cancelled';
	who: string;
	first: string;
	where: string;
	cafeLabel: string;
	placeId: number | null;
	activity: string;
	until: string;
	when: string;
	ask: boolean;
	avatarUrl: string | null;
	projectName: string | null;
	projectId: number | null;
	userId: string | null;
	title: string;
	description: string;
};

const ZONE = 'America/Los_Angeles';

function dayKey(d: Date): string {
	return d.toLocaleDateString('en-CA', { timeZone: ZONE });
}

function untilLabel(iso: string): string {
	const d = new Date(iso);
	return d
		.toLocaleTimeString('en-US', { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined, timeZone: ZONE })
		.replace(' ', '')
		.toLowerCase();
}

function whenLabel(iso: string): string {
	const start = new Date(iso);
	const ago = Math.round((new Date(dayKey(new Date())).getTime() - new Date(dayKey(start)).getTime()) / 86400e3);
	if (ago <= 0) return 'earlier today';
	if (ago === 1) return 'yesterday';
	return `on ${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: ZONE })}`;
}

function milesLabel(miles: number | null): string | null {
	if (miles == null || !Number.isFinite(miles)) return null;
	return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

/** Copy for the public postup link, from `GET /api/postups/:id`. */
export function inviteView(page: PostupPage): InviteView {
	const p = page.postup;
	const who = p.displayName || p.name;
	const where = p.placeName || p.location;
	const miles = milesLabel(page.miles);
	const live = p.state === 'live';
	const cancelled = p.state === 'cancelled';
	const until = untilLabel(p.endsAt);
	const activity = p.activity;
	return {
		id: p.id,
		kind: live ? 'live' : cancelled ? 'cancelled' : 'ended',
		who,
		first: who.split(' ')[0] || who,
		where,
		cafeLabel: miles ? `${where} · ${miles}` : where,
		placeId: p.placeId,
		activity,
		until,
		when: whenLabel(p.startTime),
		ask: p.joinMode === 'ask',
		avatarUrl: p.avatarUrl,
		projectName: p.projectName,
		projectId: p.projectId,
		userId: p.userId,
		title: live ? `${who} is working at ${where}` : `${who} posted up at ${where}`,
		description: live ? `${activity} · here till ${until}. Join on PostUp.` : `${activity}. See who's posted up nearby now.`
	};
}
