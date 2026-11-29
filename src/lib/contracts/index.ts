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
	providers: ProviderName[];
};

/** `GET /api/me` — the signed-in profile. 401 when signed out. */
export type MePayload = SessionUser & {
	bio: string | null;
	email: string | null;
	notifyPrefs: Partial<Record<'requests' | 'joins' | 'messages' | 'follows', boolean>> | null;
};

export type ProjectUpdateInput = {
	/** Required. One line, at most {@link PITCH_MAX} characters. */
	pitch: string;
	notes?: string;
	title?: string;
};

export type ProjectUpdate = {
	id: number;
	projectId: number;
	pitch: string | null;
	title: string | null;
	body: string;
	occurredAt: string;
};

export type ApiErrorBody = { error: string };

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
	{ method: 'GET', path: '/api/feed', auth: 'public', area: 'home-browse', purpose: 'Nearby feed when nobody is live' },
	{ method: 'GET', path: '/api/places/nearby', auth: 'public', area: 'home-browse', purpose: 'Cafes near a point' },
	{ method: 'GET', path: '/api/places/refresh', auth: 'public', area: 'home-browse', purpose: 'Refresh a Google place' },
	{ method: 'POST', path: '/api/places/parking', auth: 'public', area: 'home-browse', purpose: 'Parking note for a place' },
	{ method: 'GET', path: '/api/postups/:id', auth: 'public', area: 'postup-join', purpose: 'Postup page payload (PostupPage), cafe redacted in ask mode' },
	{ method: 'PATCH', path: '/api/postups/:id', auth: 'session', area: 'post-host', purpose: 'Host edits or ends a postup' },
	{ method: 'POST', path: '/api/postups/:id/join', auth: 'session', area: 'postup-join', purpose: 'Join or ask to join' },
	{ method: 'DELETE', path: '/api/postups/:id/join', auth: 'session', area: 'postup-join', purpose: 'Leave' },
	{ method: 'PATCH', path: '/api/postups/:id/requests/:rid', auth: 'session', area: 'post-host', purpose: 'Host approves or declines' },
	{ method: 'GET', path: '/api/postups/:id/messages', auth: 'session', area: 'inbox-social', purpose: 'Group chat history' },
	{ method: 'POST', path: '/api/postups/:id/messages', auth: 'session', area: 'inbox-social', purpose: 'Send a chat message' },
	{ method: 'POST', path: '/api/projects', auth: 'session', area: 'projects', purpose: 'Create a project' },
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
