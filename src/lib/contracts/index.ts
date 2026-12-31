/**
 * Shared API contracts for the final-phase app.
 * Area agents import types from here. The human-readable list is docs/api-contracts.md.
 *
 * The Capacitor shell is a static SPA, so screens call these endpoints through
 * `$lib/api/client` (relative `/api` paths). Do not add new `+page.server.ts`
 * loads or form actions.
 */

export const PITCH_MAX = 60;

export type ProviderName = 'google' | 'apple' | 'mock';

export type SessionUser = {
	id: string;
	username: string;
	displayName: string | null;
	avatarUrl: string | null;
};

/** `GET /api/session` — shell bootstrap. Replaces the root layout server load. */
export type SessionPayload = {
	user: SessionUser | null;
	unreadInbox: number;
	/** The signed-in user's agent drafts waiting for review (/drafts). */
	draftsWaiting: number;
	providers: ProviderName[];
	/** Password login is offered. False on production unless PUBLIC_FF_PASSWORD=1. */
	password: boolean;
	/** Photo uploads work here. False on Vercel until object storage exists: hide every upload control. */
	uploads: boolean;
};

/** `GET /api/me` — the signed-in profile. 401 when signed out. */
export type MePayload = SessionUser & {
	bio: string | null;
	email: string | null;
	notifyPrefs: Partial<Record<'requests' | 'joins' | 'messages' | 'follows', boolean>> | null;
};

/** Inbox and profile. Handlers live on the inbox branch. */
export type InboxChat = {
	postId: number;
	title: string;
	mine: boolean;
	who: string;
	avatarUrl: string | null;
	endedAt: string | null;
	state: 'live' | 'ended' | 'cancelled';
	last: { body: string; at: string; name: string } | null;
	unread: number;
};

export type ActivityItem = {
	id: number;
	type: string;
	postId: number | null;
	body: string | null;
	createdAt: string;
	readAt: string | null;
	actor: string | null;
	actorUsername: string | null;
	actorAvatar: string | null;
};

export type ChatMessage = {
	id: number;
	userId: string;
	name: string;
	avatarUrl: string | null;
	body: string;
	createdAt: string;
};

export type ChatMember = { id: string | null; name: string; avatarUrl: string | null };

export type ChatThread = {
	messages: ChatMessage[];
	canWrite: boolean;
	readableUntil: string;
	postup: {
		id: number;
		activity: string;
		state: 'live' | 'ended' | 'cancelled';
		userId: string | null;
		who: string;
		username: string | null;
		cafe: string;
		endsAt: string;
	};
	members: ChatMember[];
};

export type PublicProfile = {
	id: string;
	username: string;
	name: string;
	bio: string | null;
	avatarUrl: string | null;
	since: string;
	followers: number;
	postCount: number;
	live: { id: number; cafe: string; endsAt: string; startTime: string; project: string | null } | null;
	cafes: { id: number; name: string; n: number }[];
	projects: { id: number; name: string; short: string | null; updatedAt: string; cover?: string | null; coverAlt?: string | null }[];
	/** Their latest updates on public projects, newest first (at most 6). */
	updates?: UpdateCardView[];
	posts: { id: number; activity: string; where: string; placeId: number | null; at: string }[];
};

export type ProfilePage = {
	profile: PublicProfile;
	isMe: boolean;
	requests: number;
	signedIn: boolean;
	following: boolean;
};

export type NotifyPrefs = Partial<Record<'requests' | 'joins' | 'messages' | 'follows', boolean>>;

export type BlockedPerson = { id: string; name: string; username: string };

export type ReportRow = {
	id: number;
	targetType: string;
	targetId: string;
	reason: string;
	details: string | null;
	createdAt: string;
};

/** GET /api/admin/activity (admins only; 404 for everyone else). Usernames and text stay on this page. */
export type AdminActivityKind = 'signup' | 'postup' | 'project' | 'update' | 'report';
export type AdminActivityCounts = Record<'signups' | 'postups' | 'projects' | 'updates' | 'reports', number>;
export type AdminActivity = {
	counts: { hour: AdminActivityCounts; day: AdminActivityCounts; week: AdminActivityCounts };
	/** Newest first, the last 7 days, at most 50. */
	recent: { kind: AdminActivityKind; at: string; username: string | null; text: string; href: string | null }[];
	/** Accounts that made at least `thresholds.userWrites10Min` posts within 10 minutes in the last 7 days. */
	fast: { username: string; most: number; lastAt: string }[];
	surges: { kind: 'signups' | 'posts' | 'user-writes' | 'views'; lastSentAt: string | null }[];
	thresholds: { signupsPerHour: number; postsPerHour: number; userWrites10Min: number };
	openReports: number;
	/** MCP tool calls per grant over 7 days, counts only. */
	mcp: { label: string; calls: number; lastDay: string }[];
	/** Agent drafts waiting for their owners, all users. */
	draftsWaiting: number;
	/** Page views, aggregate only. `daily` is the last 14 UTC days, oldest first, zero-filled. */
	views: {
		hour: number;
		day: number;
		week: number;
		top: { path: string; count: number }[];
		daily: { day: string; count: number }[];
		/** ALERT_VIEWS_PER_HOUR, or null when the spike alert is off. */
		alertPerHour: number | null;
	};
	/** NTFY_TOPIC is set, so pushes go out. */
	alertsOn: boolean;
};

/** GET /api/drafts: an agent draft as the owner reviews it. `payload` is the latest version. */
export type DraftKind = 'create' | 'update' | 'status_update' | 'postup';
export type Draft = {
	id: number;
	action: DraftKind;
	status: 'pending' | 'applied' | 'rejected' | 'withdrawn' | 'published' | 'unpublished';
	payload: Record<string, unknown>;
	createdAt: string;
	updatedAt: string;
	editedBy: 'agent' | 'owner' | null;
	ownerEdited: boolean;
	revisions: { at: string; by: 'agent' | 'owner'; fields: string[]; note?: string }[];
	agent: { label: string | null; ref: string; scope: string | null; autoPublish: boolean };
	project: { id: number; name: string } | null;
	/** An update waiting on a new-project draft (approve that first). */
	projectDraft: { id: number; name: string } | null;
	place: { id: number; name: string } | null;
	postupProject: { id: number; name: string } | null;
};
export type DraftsPayload = { pending: Draft[]; published: Draft[] };

/** One row on /drafts: a new project with its updates, an existing project with pending drafts, or past postups. */
export type DraftGroupSummary = {
	/** `d<draftId>` (new project), `p<projectId>` (existing project) or `postups`. */
	key: string;
	kind: 'new' | 'existing' | 'postups';
	name: string;
	type: string | null;
	projectId: number | null;
	thumb: string | null;
	pending: { project: number; updates: number; withMedia: number; postups: number };
	total: number;
	/** occurredAt range of the group's updates. */
	from: string | null;
	to: string | null;
	lastAt: string | null;
};

/** `GET /api/drafts/groups/{key}`: everything in one group, pending and decided in the last 30 days. */
export type DraftGroupDetail = DraftGroupSummary & {
	current: { id: number; name: string; type: string; shortDescription: string; description: string; active: boolean; coverMedia: ProjectCover | null } | null;
	/** The new-project draft, and any pending edits to the existing project. */
	projectDrafts: Draft[];
	/** Update drafts, oldest first by occurredAt. */
	updates: Draft[];
	postups: Draft[];
	prev: string | null;
	next: string | null;
};
export type AgentTokenRow = {
	id: string;
	scope: string;
	expiresAt: string;
	createdAt: string;
	revokedAt: string | null;
	agentSessionId: string;
	label: string | null;
	autoPublish: boolean;
	/** An MCP OAuth grant rather than a handoff token. */
	mcp?: boolean;
};

export type ProjectUpdateInput = {
	/** Required. One line, at most {@link PITCH_MAX} characters. */
	pitch: string;
	/** The tweet text, at most {@link UPDATE_TEXT_MAX} characters in the composer. */
	notes?: string;
	title?: string;
	/** Optional long form (markdown) behind "Read more". */
	article?: string;
	/** Up to 4 items whose URLs came from direct uploads (`uploadMedia`). */
	media?: { url: string; alt?: string | null; poster?: string | null }[];
};

/** A picture or short video on an update. `url` is always on our own storage (R2 or /uploads/media/). */
export type UpdateMedia = {
	url: string;
	kind: 'image' | 'video';
	width?: number | null;
	height?: number | null;
	alt?: string | null;
	/** Video only: a still shown before it plays (an image URL on our storage). */
	poster?: string | null;
};

/**
 * A project's cover picture: an image uploaded to our storage (like update media). Set from the
 * project edit screen, the draft review, or an agent's `cover` on a project draft. Without one,
 * a project shows its newest update's first image (or a video's poster).
 */
export type ProjectCover = { url: string; alt?: string | null; width?: number | null; height?: number | null };

/** Tweet text limit for an update's `body`. Longer stories go in `article`. */
export const UPDATE_TEXT_MAX = 280;
export const UPDATE_MEDIA_MAX = 4;

/** `POST /api/media/uploads` (owner) and `POST /api/agent/media` / MCP `request_media_upload` (agents). */
export type MediaUploadTicket = {
	id: string;
	/** Use this in an update's or draft's `media` once the bytes are uploaded. */
	url: string;
	kind: 'image' | 'video';
	upload: { method: 'PUT'; url: string; headers: Record<string, string> };
	expiresAt: string;
};

/** One update shaped as a tweet card. Older rows: images pulled out of the markdown body into `media`. */
export type UpdateCardView = {
	id: number;
	projectId: number;
	projectName: string;
	projectIcon: string | null;
	pitch: string | null;
	title: string | null;
	/** Tweet text, images removed. */
	text: string;
	media: UpdateMedia[];
	article: string | null;
	at: string;
	when: string;
};

export type ProjectUpdate = {
	id: number;
	projectId: number;
	pitch: string | null;
	title: string | null;
	body: string;
	media: UpdateMedia[];
	article: string | null;
	occurredAt: string;
};

export type ApiErrorBody = { error: string; code?: string };

/** One live postup for the signed-in host. `GET /api/postups?mine=1`. */
export type HostLive = {
	id: number;
	placeName: string;
	endsAt: string;
};

/** Projects the poster can attach, plus their live postup if they have one. */
export type HostContext = {
	live: HostLive | null;
	projects: { id: number; name: string }[];
};

export type CreatePostupInput = {
	activity?: string;
	projectId?: number | null;
	joinMode?: 'open' | 'ask';
	/** `1h` | `2h` | `3h`, or `at` with {@link CreatePostupInput.untilAt}. */
	until?: string;
	untilAt?: string;
	placeId?: number | null;
	placeName: string;
	latitude: number;
	longitude: number;
	googlePlaceId?: string | null;
};

/** Fields the post and host screens read from `GET /api/postups/:id`. */
export type PostupDetail = {
	id: number;
	userId: string | null;
	activity: string;
	location: string;
	placeId: number | null;
	placeName: string | null;
	latitude: number | null;
	longitude: number | null;
	joinMode: string;
	projectId: number | null;
	projectName: string | null;
	endsAt: string;
	state: 'live' | 'ended' | 'cancelled';
	photoUrl: string | null;
};

export type PostupPatch =
	| { action: 'extend'; minutes?: number; hours?: number }
	| { action: 'end' }
	| { action: 'cancel' }
	| {
			action: 'edit';
			activity?: string;
			joinMode?: 'open' | 'ask';
			projectId?: number | null;
			placeId?: number;
			untilHours?: number;
	  };

/** A cafe from `GET /api/places/nearby`. */
export type NearbyPlace = {
	id: number;
	name: string;
	address: string;
	latitude: number;
	longitude: number;
	googlePlaceId: string | null;
};

/** One postup after ask-mode cafe redaction. Times are ISO strings. */
export type Postup = {
	id: number;
	userId: string | null;
	name: string;
	displayName: string | null;
	username: string | null;
	avatarUrl: string | null;
	activity: string;
	goals: string | null;
	note: string | null;
	photoUrl: string | null;
	location: string;
	neighborhood: string | null;
	locality: string | null;
	placeId: number | null;
	placeName: string | null;
	latitude: number | null;
	longitude: number | null;
	startTime: string;
	endsAt: string;
	hours: number;
	status: 'live' | 'ended' | 'cancelled';
	state: 'live' | 'ended' | 'cancelled';
	joinMode: 'open' | 'ask';
	capacity: number | null;
	projectId: number | null;
	projectName: string | null;
};

export type PostupRequest = {
	id: number;
	userId: string;
	name: string;
	avatarUrl: string | null;
	reason: string | null;
	status: string;
	createdAt: string;
};

export type PostupJoiner = {
	id: number;
	name: string;
	avatarUrl: string | null;
	at: string;
};

/** `GET /api/postups/:id`. Same redaction as the postup page load. `?view=1` is the peek that keeps the tab bar off. */
export type PostupPage = {
	title: string;
	postup: Postup;
	hideCafe: boolean;
	isOwner: boolean;
	signedIn: boolean;
	myRequest: { id: number; status: string } | null;
	requests: PostupRequest[];
	joiners: PostupJoiner[];
	joinedCount: number;
	full: boolean;
	miles: number | null;
	center: { latitude: number; longitude: number };
	following: boolean;
	joinEnabled: boolean;
	chatEnabled: boolean;
	shareEnabled: boolean;
	noTabs: boolean;
};

export type FollowTarget = { targetType: 'user' | 'project'; targetId: string | number };

/** Home screen. Handlers live on the home-browse branch. */
export type HomeLive = {
	id: number;
	name: string;
	avatarUrl: string | null;
	cafe: string;
	placeId: number | null;
	project: string | null;
	projectId: number | null;
	endsAt: string;
};

export type HomeLately = {
	id: number;
	who: string;
	username: string | null;
	avatarUrl: string | null;
	cafe: string;
	placeId: number | null;
	projectName: string | null;
	projectId: number | null;
	joined: number;
	photo: string | null;
	when: string;
};

export type HomeUpdate = { id: number; pitch: string; meta: string; href: string };

/** One project row on home: its cover and description, then its newest updates as tweet cards, scrolling sideways. */
export type HomeProject = {
	id: number;
	name: string;
	type: string | null;
	short: string;
	/** The long description without markdown images. The card cuts it to a few lines. */
	about: string;
	cover: ProjectCover | null;
	owner: string | null;
	ownerAvatar: string | null;
	/** "Blue Bottle · 0.4 mi" or the area name. */
	meta: string;
	/** Up to six newest updates, newest first. */
	cards: UpdateCardView[];
	/** All of the project's updates (the row's "See all" card). */
	updateCount: number;
};

export type HomeWeek = { id: number; name: string; n: number; who: string[]; latitude: number; longitude: number };

export type MapPin = {
	id: number;
	name: string;
	activity: string;
	location: string;
	latitude: number;
	longitude: number;
	startTime: string;
	hours: number;
	cafeHidden?: boolean;
};

export type HomePayload = {
	areaName: string;
	location: { latitude: number; longitude: number; city?: string; country?: string };
	locationSource: 'precise' | 'ip' | 'default';
	live: HomeLive[];
	lately: HomeLately[];
	updates: HomeUpdate[];
	/** The same projects as `updates`, with covers and their newest update cards. */
	projects: HomeProject[];
	week: HomeWeek[];
	myLive: { id: number; activity: string } | null;
	pins: MapPin[];
};

export type NearbyItem =
	| {
			kind: 'postup';
			id: number;
			at: string;
			who: string;
			username: string | null;
			avatarUrl: string | null;
			activity: string;
			cafe: string;
			placeId: number | null;
			projectName: string | null;
			projectId: number | null;
			live: boolean;
			miles: number | null;
			photo: string | null;
			joined: string[];
			when: string;
	  }
	| {
			kind: 'update';
			id: number;
			at: string;
			projectId: number;
			projectName: string;
			pitch: string | null;
			title: string | null;
			body: string;
			who: string | null;
			username: string | null;
			avatarUrl: string | null;
			photo: string | null;
			card?: UpdateCardView;
			when: string;
	  };

export type NearbyPayload = {
	title: string;
	items: NearbyItem[];
	weekCount: number;
	anyLive: boolean;
	projects: HomeUpdate[];
	/** When nobody is live: the first projects with covers and their newest update cards. */
	projectCards?: HomeProject[];
	week: { id: number; name: string; n: number; who: string[] }[];
	area: string;
};

export type CafeHere = {
	id: number;
	who: string;
	avatarUrl: string | null;
	project: string | null;
	projectId: number | null;
	cafe: string;
	endsAt: string;
	ask: boolean;
};

export type CafePayload = {
	title: string;
	miles: number;
	photo: { src: string; who: string | null } | null;
	hereNow: CafeHere[];
	week: { n: number; who: string[]; regular: string | null; regularId: number | null };
	place: { id: number; name: string; address: string; latitude: number; longitude: number; googlePlaceId: string | null };
};

export type CafePick = { id: number; name: string; miles: number; live: number; address: string };

export type CafePickPayload = { places: CafePick[]; area: string };

export type PlaceInput = {
	name: string;
	address: string;
	latitude: number;
	longitude: number;
	mapboxId?: string | null;
	googlePlaceId?: string | null;
	category?: string | null;
};

/** Project list. Handlers live on the projects branch. */
export type ProjectCardDto = {
	id: number;
	name: string;
	type: string | null;
	short: string;
	cover: string | null;
	coverAlt?: string | null;
	owner: string | null;
	ownerAvatar: string | null;
	lastUpdate: string | null;
	lastAt: string | null;
	when: string;
	cafe: string | null;
	week: number;
};

export type ProjectUpdateFeedItem = {
	id: number;
	projectId: number;
	projectName: string;
	pitch: string;
	owner: string | null;
	when: string;
	followers: number;
	cover: string | null;
	image: string | null;
	at: string;
	card: UpdateCardView;
};

export type ProjectListPayload = { cards: ProjectCardDto[]; updates: ProjectUpdateFeedItem[]; pending: number };

export type ProjectPageUpdate = {
	id: number;
	pitch: string | null;
	title: string | null;
	body: string;
	image: string | null;
	at: string;
	when: string;
	placeName: string | null;
	placeId: number | null;
	card: UpdateCardView;
};

export type ProjectPagePayload = {
	project: {
		id: number;
		name: string;
		type: string | null;
		short: string;
		about: string;
		/** The picture shown: the set cover, else the newest update's first image. */
		cover: string | null;
		coverAlt?: string | null;
		/** The cover the owner set, if any (the edit screen shows it). */
		coverMedia: ProjectCover | null;
		/** The description as stored (markdown). Owner only, for the edit screen. */
		description?: string;
		owner: string | null;
		ownerUsername: string | null;
		ownerAvatar: string | null;
	};
	isOwner: boolean;
	signedIn: boolean;
	following: boolean;
	stats: { total: number; week: number; who: string[]; weekCafe: string | null };
	live: { id: number; who: string; avatarUrl: string | null; cafe: string; placeId: number | null; endsAt: string }[];
	liveId: number | null;
	updates: ProjectPageUpdate[];
};

export type ProjectAttachPayload = { project: { id: number; name: string }; places: { id: number; name: string }[] };

export type ProjectBoardProject = {
	id: number;
	name: string;
	type: string;
	shortDescription: string;
	description: string;
	active: boolean;
	userId: string | null;
	createdAt: string;
	updatedAt: string;
	lastPostUpAt: string | null;
	statuses: { id: number; title: string | null; body: string; pitch: string | null; occurredAt: string }[];
};

export type ProjectBoardChange = { id: number; action: string; payload: unknown; targetProjectId: number | null; status: string };

export type ProjectBoardPayload = { projects: ProjectBoardProject[]; pendingChanges: ProjectBoardChange[] };

/** Trim and enforce the 60-character pitch. Counts Unicode code points. */
export function cleanPitch(raw: unknown): { ok: true; pitch: string } | { ok: false; error: string } {
	if (typeof raw !== 'string') return { ok: false, error: 'pitch is required' };
	const pitch = raw.trim();
	if (!pitch) return { ok: false, error: 'pitch is required' };
	if ([...pitch].length > PITCH_MAX) return { ok: false, error: `pitch must be at most ${PITCH_MAX} characters` };
	return { ok: true, pitch };
}

export type Area =
	| 'foundation'
	| 'home-browse'
	| 'postup-join'
	| 'post-host'
	| 'projects'
	| 'inbox-social'
	| 'profile-system'
	| 'backend';

export type Endpoint = {
	method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
	path: string;
	auth: 'public' | 'session' | 'agent';
	area: Area;
	purpose: string;
};

/** Endpoints area agents should call. Agent-token routes stay on the backend area. */
export const ENDPOINTS: Endpoint[] = [
	{ method: 'GET', path: '/api/session', auth: 'public', area: 'foundation', purpose: 'Shell: user, unread count, oauth providers' },
	{ method: 'GET', path: '/api/me', auth: 'session', area: 'foundation', purpose: 'Signed-in profile' },
	{ method: 'PATCH', path: '/api/me', auth: 'session', area: 'inbox-social', purpose: 'Save display name and bio. Handler is on the inbox branch' },
	{ method: 'GET', path: '/api/inbox', auth: 'session', area: 'inbox-social', purpose: 'Chat list. 401 when signed out. Handler is on the inbox branch' },
	{ method: 'GET', path: '/api/activity', auth: 'session', area: 'inbox-social', purpose: 'Notifications. 401 when signed out. Handler is on the inbox branch' },
	{ method: 'POST', path: '/api/notifications/read', auth: 'session', area: 'inbox-social', purpose: 'Mark notifications read. Handler is on the inbox branch' },
	{ method: 'GET', path: '/api/postups/:id/messages', auth: 'session', area: 'inbox-social', purpose: 'Chat thread. Handler is on the inbox branch' },
	{ method: 'POST', path: '/api/postups/:id/messages', auth: 'session', area: 'inbox-social', purpose: 'Send a chat message. Handler is on the inbox branch' },
	{ method: 'GET', path: '/api/profiles/:username', auth: 'public', area: 'inbox-social', purpose: 'Public profile page. Handler is on the inbox branch' },
	{ method: 'DELETE', path: '/api/me', auth: 'session', area: 'profile-system', purpose: 'Delete the account and clear the session. Handler is on the profile branch' },
	{ method: 'POST', path: '/api/auth/signout', auth: 'session', area: 'profile-system', purpose: 'Clear the session. Handler is on the profile branch' },
	{ method: 'POST', path: '/api/auth/password', auth: 'public', area: 'profile-system', purpose: 'Password login or register. 404 on production unless PUBLIC_FF_PASSWORD=1' },
	{ method: 'GET', path: '/api/blocks', auth: 'session', area: 'profile-system', purpose: 'People the caller has blocked. Handler is on the profile branch' },
	{ method: 'GET', path: '/api/reports', auth: 'session', area: 'profile-system', purpose: 'Admin report list. 404 otherwise. Handler is on the profile branch' },
	{ method: 'POST', path: '/api/reports/:id', auth: 'session', area: 'profile-system', purpose: 'Hide or dismiss a report. 404 otherwise. Handler is on the profile branch' },
	{ method: 'GET', path: '/api/people/:id', auth: 'public', area: 'profile-system', purpose: 'Name for the report screen. 404 if gone. Handler is on the profile branch' },
	{ method: 'GET', path: '/api/home', auth: 'public', area: 'home-browse', purpose: 'Home screen (HomePayload). Handler is on the home-browse branch' },
	{ method: 'GET', path: '/api/nearby', auth: 'public', area: 'home-browse', purpose: 'Nearby screen (NearbyPayload). Handler is on the home-browse branch' },
	{ method: 'GET', path: '/api/places', auth: 'public', area: 'home-browse', purpose: 'Cafe picks (CafePickPayload). Handler is on the home-browse branch' },
	{ method: 'POST', path: '/api/places', auth: 'session', area: 'home-browse', purpose: 'Create a place. SSO account required. Handler is on the home-browse branch' },
	{ method: 'GET', path: '/api/places/:id', auth: 'public', area: 'home-browse', purpose: 'Cafe page (CafePayload). Handler is on the home-browse branch' },
	{ method: 'POST', path: '/api/location', auth: 'public', area: 'home-browse', purpose: 'Save the location cookie. Handler is on the home-browse branch' },
	{ method: 'GET', path: '/api/feed', auth: 'public', area: 'home-browse', purpose: 'Nearby feed when nobody is live' },
	{ method: 'GET', path: '/api/places/nearby', auth: 'public', area: 'home-browse', purpose: 'Cafes near a point' },
	{ method: 'GET', path: '/api/places/refresh', auth: 'session', area: 'home-browse', purpose: 'Refresh a Google place. Signed-in only; area-home owns the handler' },
	{ method: 'POST', path: '/api/places/parking', auth: 'public', area: 'home-browse', purpose: 'Parking note for a place' },
	{ method: 'GET', path: '/api/postups?mine=1', auth: 'public', area: 'post-host', purpose: 'Caller live postup and their projects' },
	{ method: 'POST', path: '/api/postups', auth: 'session', area: 'post-host', purpose: 'Create a postup' },
	{ method: 'GET', path: '/api/postups/:id', auth: 'public', area: 'postup-join', purpose: 'Postup page payload (PostupPage), cafe redacted in ask mode' },
	{ method: 'PATCH', path: '/api/postups/:id', auth: 'session', area: 'post-host', purpose: 'Host edits or ends a postup' },
	{ method: 'POST', path: '/api/postups/:id/photo', auth: 'session', area: 'post-host', purpose: 'Host spot photo' },
	{ method: 'POST', path: '/api/postups/:id/join', auth: 'session', area: 'postup-join', purpose: 'Join or ask to join' },
	{ method: 'DELETE', path: '/api/postups/:id/join', auth: 'session', area: 'postup-join', purpose: 'Leave' },
	{ method: 'PATCH', path: '/api/postups/:id/requests/:rid', auth: 'session', area: 'post-host', purpose: 'Host approves or declines' },
	{ method: 'GET', path: '/api/postups/:id/messages', auth: 'session', area: 'inbox-social', purpose: 'Group chat history' },
	{ method: 'POST', path: '/api/postups/:id/messages', auth: 'session', area: 'inbox-social', purpose: 'Send a chat message' },
	{ method: 'GET', path: '/api/projects', auth: 'public', area: 'projects', purpose: 'Project cards and the Updates feed' },
	{ method: 'POST', path: '/api/projects', auth: 'session', area: 'projects', purpose: 'Create a project' },
	{ method: 'GET', path: '/api/projects/:id', auth: 'public', area: 'projects', purpose: 'One project' },
	{ method: 'GET', path: '/api/projects/:id/postup', auth: 'public', area: 'projects', purpose: 'Nearby places for posting up on a project' },
	{ method: 'POST', path: '/api/projects/:id/postup', auth: 'session', area: 'projects', purpose: 'Post up for a project' },
	{ method: 'GET', path: '/api/projects/agent', auth: 'public', area: 'projects', purpose: 'Agent project board' },
	{ method: 'POST', path: '/api/projects/:id/updates', auth: 'session', area: 'projects', purpose: 'Post an update with a 60-character pitch' },
	{ method: 'POST', path: '/api/projects/:id/images', auth: 'session', area: 'projects', purpose: 'Upload a project image' },
	{ method: 'POST', path: '/api/follows', auth: 'session', area: 'inbox-social', purpose: 'Follow a person or project' },
	{ method: 'DELETE', path: '/api/follows', auth: 'session', area: 'inbox-social', purpose: 'Unfollow' },
	{ method: 'POST', path: '/api/notifications/read', auth: 'session', area: 'inbox-social', purpose: 'Mark notifications read' },
	{ method: 'POST', path: '/api/blocks', auth: 'session', area: 'profile-system', purpose: 'Block a person' },
	{ method: 'DELETE', path: '/api/blocks', auth: 'session', area: 'profile-system', purpose: 'Unblock' },
	{ method: 'POST', path: '/api/reports', auth: 'session', area: 'profile-system', purpose: 'Report a user, postup, message, or project' },
	{ method: 'POST', path: '/api/devices', auth: 'session', area: 'backend', purpose: 'Register a native push token' },
	{ method: 'POST', path: '/api/auth/native', auth: 'public', area: 'backend', purpose: 'Native sign-in. Owned by the native agent; do not change it here' }
];
