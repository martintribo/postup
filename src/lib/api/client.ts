/**
 * Typed API client. Paths are relative (`/api/...`) so the native shell can
 * rebase them. Pass SvelteKit's `fetch` from a load function during SSR.
 */
import {
	cleanPitch,
	type CafePayload,
	type CafePickPayload,
	type CreatePostupInput,
	type FollowTarget,
	type HomePayload,
	type HostContext,
	type ActivityItem,
	type ChatMessage,
	type ChatThread,
	type HostLive,
	type InboxChat,
	type BlockedPerson,
	type MePayload,
	type NotifyPrefs,
	type ReportRow,
	type DraftsPayload,
	type AgentTokenRow,
	type AdminActivity,
	type NearbyPayload,
	type NearbyPlace,
	type PlaceInput,
	type PostupDetail,
	type PostupPage,
	type PostupPatch,
	type ProfilePage,
	type ProjectAttachPayload,
	type ProjectBoardPayload,
	type ProjectListPayload,
	type ProjectPagePayload,
	type ProjectUpdate,
	type ProjectUpdateInput,
	type MediaUploadTicket,
	type ProjectCover,
	type DraftGroupDetail,
	type DraftGroupSummary,
	type SessionPayload
} from '$lib/contracts';

export class ApiError extends Error {
	status: number;
	code?: string;
	live?: HostLive;
	constructor(status: number, message: string, extra?: { code?: string; live?: HostLive }) {
		super(message);
		this.status = status;
		this.name = 'ApiError';
		this.code = extra?.code;
		this.live = extra?.live;
	}
}

async function send<T>(fetchFn: typeof fetch, path: string, init?: RequestInit): Promise<T> {
	const headers = new Headers(init?.headers);
	headers.set('accept', 'application/json');
	// A FormData body must keep the browser's multipart boundary.
	if (init?.body && !(init.body instanceof FormData) && !headers.has('content-type')) headers.set('content-type', 'application/json');
	const res = await fetchFn(path, { ...init, headers });
	if (!res.ok) {
		let message = res.statusText || 'Request failed';
		let code: string | undefined;
		let live: HostLive | undefined;
		try {
			const body = (await res.json()) as { error?: unknown; code?: unknown; live?: HostLive };
			if (typeof body?.error === 'string') message = body.error;
			if (typeof body?.code === 'string') code = body.code;
			if (body?.live && typeof body.live.id === 'number') live = body.live;
		} catch {
			/* non-JSON error body */
		}
		throw new ApiError(res.status, message, { code, live });
	}
	if (res.status === 204) return undefined as T;
	return (await res.json()) as T;
}

/** Count a client-side page view (POST /api/views). Fire and forget; never throws. */
export function sendView(path: string, fetchFn: typeof fetch = fetch): void {
	try {
		void fetchFn('/api/views', {
			method: 'POST',
			keepalive: true,
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ path })
		}).catch(() => {});
	} catch {
		// Counting must never break navigation.
	}
}

export function getSession(fetchFn: typeof fetch = fetch): Promise<SessionPayload> {
	return send(fetchFn, '/api/session');
}

export function getMe(fetchFn: typeof fetch = fetch): Promise<MePayload> {
	return send(fetchFn, '/api/me');
}

export function saveProfile(
	input: { displayName?: string; bio?: string },
	fetchFn: typeof fetch = fetch
): Promise<MePayload> {
	return send(fetchFn, '/api/me', { method: 'PATCH', body: JSON.stringify(input) });
}

export function updateNotifyPrefs(notifyPrefs: NotifyPrefs, fetchFn: typeof fetch = fetch): Promise<MePayload> {
	// keepalive: a toggle followed by leaving the page still saves.
	return send(fetchFn, '/api/me', { method: 'PATCH', body: JSON.stringify({ notifyPrefs }), keepalive: true });
}

export function deleteMe(fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, '/api/me', { method: 'DELETE' });
}

export function signOut(fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, '/api/auth/signout', { method: 'POST' });
}

export function passwordAuth(
	input: { username: string; password: string; mode: 'login' | 'register' },
	fetchFn: typeof fetch = fetch
): Promise<{ ok: true }> {
	return send(fetchFn, '/api/auth/password', { method: 'POST', body: JSON.stringify(input) });
}

export function listBlocked(fetchFn: typeof fetch = fetch): Promise<{ blocked: BlockedPerson[] }> {
	return send(fetchFn, '/api/blocks');
}

export function unblockPerson(userId: string, fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, '/api/blocks', { method: 'DELETE', body: JSON.stringify({ userId }) });
}

export function fileReport(
	input: { targetType: string; targetId: string | number; reason: string; details?: string },
	fetchFn: typeof fetch = fetch
): Promise<{ report: { id: number } }> {
	return send(fetchFn, '/api/reports', { method: 'POST', body: JSON.stringify(input) });
}

export function listReports(fetchFn: typeof fetch = fetch): Promise<{ reports: ReportRow[] }> {
	return send(fetchFn, '/api/reports');
}

/** Admin dashboard data. 404 for anyone who is not an admin. */
export function getAdminActivity(fetchFn: typeof fetch = fetch): Promise<AdminActivity> {
	return send(fetchFn, '/api/admin/activity');
}

/** The signed-in owner's agent drafts. 401 when signed out. */
export function getDrafts(fetchFn: typeof fetch = fetch): Promise<DraftsPayload> {
	return send(fetchFn, '/api/drafts');
}

export function getDraftGroups(fetchFn: typeof fetch = fetch): Promise<{ groups: DraftGroupSummary[] }> {
	return send(fetchFn, '/api/drafts/groups');
}

export function getDraftGroup(key: string, fetchFn: typeof fetch = fetch): Promise<{ group: DraftGroupDetail }> {
	return send(fetchFn, `/api/drafts/groups/${encodeURIComponent(key)}`);
}

export function reviewDraft(
	id: number,
	action: 'accept' | 'save' | 'reject' | 'unpublish' | 'reopen',
	edits?: Record<string, unknown>,
	fetchFn: typeof fetch = fetch
): Promise<unknown> {
	return send(fetchFn, `/api/drafts/${id}`, { method: 'POST', body: JSON.stringify({ action, ...(edits ? { edits } : {}) }) });
}

/** Owner edit of their own project. `cover: null` clears the cover (the newest update's picture shows). */
export function editProject(
	id: number,
	fields: { name?: string; shortDescription?: string; description?: string; cover?: ProjectCover | null },
	fetchFn: typeof fetch = fetch
): Promise<{ project: { id: number; name: string; cover: ProjectCover | null } }> {
	return send(fetchFn, `/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(fields) });
}

export function listAgentTokens(fetchFn: typeof fetch = fetch): Promise<{ tokens: AgentTokenRow[] }> {
	return send(fetchFn, '/api/agent/tokens');
}

export function revokeAgentToken(id: string, fetchFn: typeof fetch = fetch): Promise<unknown> {
	return send(fetchFn, '/api/agent/tokens', { method: 'DELETE', body: JSON.stringify({ id }) });
}

export function updateAgentToken(
	id: string,
	change: { label?: string | null; autoPublish?: boolean },
	fetchFn: typeof fetch = fetch
): Promise<{ token: AgentTokenRow }> {
	return send(fetchFn, '/api/agent/tokens', { method: 'PATCH', body: JSON.stringify({ id, ...change }) });
}

export function resolveReport(
	id: number,
	action: 'hide' | 'dismiss',
	fetchFn: typeof fetch = fetch
): Promise<{ ok: true }> {
	return send(fetchFn, `/api/reports/${id}`, { method: 'POST', body: JSON.stringify({ action }) });
}

export function getPerson(id: string, fetchFn: typeof fetch = fetch): Promise<{ id: string; name: string }> {
	return send(fetchFn, `/api/people/${encodeURIComponent(id)}`);
}

export function getInbox(fetchFn: typeof fetch = fetch): Promise<{ chats: InboxChat[] }> {
	return send(fetchFn, '/api/inbox');
}

export function getActivity(fetchFn: typeof fetch = fetch): Promise<{ items: ActivityItem[] }> {
	return send(fetchFn, '/api/activity');
}

export function markNotificationsRead(fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, '/api/notifications/read', { method: 'POST' });
}

export function getChat(postId: number, fetchFn: typeof fetch = fetch, after = 0): Promise<ChatThread> {
	return send(fetchFn, `/api/postups/${postId}/messages?after=${after}`);
}

export function sendChat(postId: number, body: string, fetchFn: typeof fetch = fetch): Promise<{ message: ChatMessage }> {
	return send(fetchFn, `/api/postups/${postId}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
}

export function getProfilePage(username: string, fetchFn: typeof fetch = fetch): Promise<ProfilePage> {
	return send(fetchFn, `/api/profiles/${encodeURIComponent(username)}`);
}

export function getPostup(id: number, fetchFn: typeof fetch = fetch, query?: { view?: '1' }): Promise<PostupPage> {
	const q = query?.view === '1' ? '?view=1' : '';
	return send(fetchFn, `/api/postups/${id}${q}`);
}

export function joinPostup(
	id: number,
	body?: { reason?: string },
	fetchFn: typeof fetch = fetch
): Promise<{ request: { id: number; status: string } }> {
	return send(fetchFn, `/api/postups/${id}/join`, { method: 'POST', body: JSON.stringify(body ?? {}) });
}

export function leavePostup(id: number, fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, `/api/postups/${id}/join`, { method: 'DELETE' });
}

export function setFollow(input: FollowTarget & { on: boolean }, fetchFn: typeof fetch = fetch): Promise<{ ok: true; following: boolean }> {
	const { on, targetType, targetId } = input;
	return send(fetchFn, '/api/follows', {
		method: on ? 'POST' : 'DELETE',
		body: JSON.stringify({ targetType, targetId })
	});
}

export function decideJoin(
	id: number,
	requestId: number,
	action: 'approve' | 'decline' | 'remove',
	fetchFn: typeof fetch = fetch
): Promise<{ request: { id: number; status: string } }> {
	return send(fetchFn, `/api/postups/${id}/requests/${requestId}`, {
		method: 'PATCH',
		body: JSON.stringify({ action })
	});
}

export function blockPerson(userId: string, fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, '/api/blocks', { method: 'POST', body: JSON.stringify({ userId }) });
}

export function getHome(fetchFn: typeof fetch = fetch): Promise<HomePayload> {
	return send(fetchFn, '/api/home');
}

export function getNearby(fetchFn: typeof fetch = fetch): Promise<NearbyPayload> {
	return send(fetchFn, '/api/nearby');
}

export function getCafe(id: number, fetchFn: typeof fetch = fetch): Promise<CafePayload> {
	return send(fetchFn, `/api/places/${id}`);
}

export function getCafePicks(fetchFn: typeof fetch = fetch, q?: string): Promise<CafePickPayload> {
	const query = q ? `?q=${encodeURIComponent(q)}` : '';
	return send(fetchFn, `/api/places${query}`);
}

export function createPlace(input: PlaceInput, fetchFn: typeof fetch = fetch): Promise<{ id: number }> {
	return send(fetchFn, '/api/places', { method: 'POST', body: JSON.stringify(input) });
}

export function setLocation(latitude: number, longitude: number, fetchFn: typeof fetch = fetch): Promise<{ ok: true }> {
	return send(fetchFn, '/api/location', { method: 'POST', body: JSON.stringify({ latitude, longitude }) });
}

export function getProjects(
	filter: 'all' | 'following' | 'mine' = 'all',
	fetchFn: typeof fetch = fetch
): Promise<ProjectListPayload> {
	const q = filter === 'all' ? '' : `?filter=${filter}`;
	return send(fetchFn, `/api/projects${q}`);
}

export function getProject(id: number, fetchFn: typeof fetch = fetch): Promise<ProjectPagePayload> {
	return send(fetchFn, `/api/projects/${id}`);
}

export function getProjectAttach(id: number, fetchFn: typeof fetch = fetch): Promise<ProjectAttachPayload> {
	return send(fetchFn, `/api/projects/${id}/postup`);
}

export function getProjectBoard(fetchFn: typeof fetch = fetch): Promise<ProjectBoardPayload> {
	return send(fetchFn, '/api/projects/agent');
}

export function createProject(
	input: { name: string; type: string; short: string; cover?: File | null },
	fetchFn: typeof fetch = fetch
): Promise<{ project: { id: number; name: string } }> {
	const cover = input.cover;
	if (cover && cover.size > 0) {
		const fd = new FormData();
		fd.set('name', input.name);
		fd.set('type', input.type);
		fd.set('short', input.short);
		fd.set('cover', cover);
		return send(fetchFn, '/api/projects', { method: 'POST', body: fd });
	}
	return send(fetchFn, '/api/projects', {
		method: 'POST',
		body: JSON.stringify({
			name: input.name,
			type: input.type,
			short: input.short,
			shortDescription: input.short,
			description: input.short
		})
	});
}

export function postUpForProject(
	projectId: number,
	input: { placeId: number; when: 'now' | 'earlier'; until: '1h' | '2h' | '3h' },
	fetchFn: typeof fetch = fetch
): Promise<{ post: { id: number }; earlier: boolean }> {
	return send(fetchFn, `/api/projects/${projectId}/postup`, { method: 'POST', body: JSON.stringify(input) });
}

export function postProjectUpdate(
	projectId: number,
	input: ProjectUpdateInput & { image?: File | null },
	fetchFn: typeof fetch = fetch
): Promise<{ update: ProjectUpdate }> {
	const pitch = cleanPitch(input.pitch);
	if (!pitch.ok) return Promise.reject(new ApiError(400, pitch.error));
	const image = input.image;
	if (image && image.size > 0) {
		const fd = new FormData();
		fd.set('pitch', pitch.pitch);
		if (input.notes) fd.set('notes', input.notes);
		if (input.title) fd.set('title', input.title);
		fd.set('image', image);
		return send(fetchFn, `/api/projects/${projectId}/updates`, { method: 'POST', body: fd });
	}
	return send(fetchFn, `/api/projects/${projectId}/updates`, {
		method: 'POST',
		body: JSON.stringify({ ...input, pitch: pitch.pitch, image: undefined })
	});
}

/**
 * Upload one picture or video straight to storage (R2 in production): ask for a one-time PUT
 * URL, send the bytes there, and return the URL to put in an update's `media`. The server checks
 * the file when the update uses it.
 */
export async function uploadMedia(file: Blob & { name?: string }, fetchFn: typeof fetch = fetch): Promise<MediaUploadTicket> {
	const ticket = await send<MediaUploadTicket>(fetchFn, '/api/media/uploads', {
		method: 'POST',
		body: JSON.stringify({ filename: file.name ?? 'upload', contentType: file.type, size: file.size })
	});
	const res = await fetchFn(ticket.upload.url, { method: 'PUT', headers: ticket.upload.headers, body: file });
	if (!res.ok) throw new ApiError(res.status, 'The upload did not go through. Try again.');
	return ticket;
}

/** Cafes near a point. The post screen sorts them and lets the poster pick. */
/** Search every cafe we have by name or address (`GET /api/places/search`). Works without Google. */
export function searchPlaces(
	q: string,
	near: { latitude: number; longitude: number } | null,
	fetchFn: typeof fetch = fetch
): Promise<{ places: NearbyPlace[] }> {
	const params = new URLSearchParams({ q });
	if (near) {
		params.set('lat', String(near.latitude));
		params.set('lng', String(near.longitude));
	}
	return send(fetchFn, `/api/places/search?${params}`);
}

export function listNearbyPlaces(
	lat: number,
	lng: number,
	fetchFn: typeof fetch = fetch
): Promise<{ places: NearbyPlace[] }> {
	const q = new URLSearchParams({ lat: String(lat), lng: String(lng) });
	return send(fetchFn, `/api/places/nearby?${q}`);
}

/** The signed-in poster's live postup and projects. Signed out: both empty. */
export function getHostContext(fetchFn: typeof fetch = fetch): Promise<HostContext> {
	return send(fetchFn, '/api/postups?mine=1');
}

/** Host edit. `getPostup` returns `PostupPage`; the postup itself is `page.postup`. */
export function patchPostup(
	id: number,
	body: PostupPatch,
	fetchFn: typeof fetch = fetch
): Promise<{ postup: PostupDetail }> {
	return send(fetchFn, `/api/postups/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function createPostup(
	input: CreatePostupInput & { photo?: File | null },
	fetchFn: typeof fetch = fetch
): Promise<{ postup: { id: number } }> {
	const photo = input.photo;
	if (photo && photo.size > 0) {
		const fd = new FormData();
		const fields: Record<string, string | number | null | undefined> = { ...input, photo: undefined };
		for (const [key, value] of Object.entries(fields)) {
			if (key === 'photo' || value == null || value === '') continue;
			fd.set(key, String(value));
		}
		fd.set('photo', photo);
		return send(fetchFn, '/api/postups', { method: 'POST', body: fd });
	}
	const { photo: _photo, ...rest } = input;
	return send(fetchFn, '/api/postups', { method: 'POST', body: JSON.stringify(rest) });
}

export function uploadPostupPhoto(
	id: number,
	photo: File,
	fetchFn: typeof fetch = fetch
): Promise<{ photoUrl: string | null }> {
	const fd = new FormData();
	fd.set('photo', photo);
	return send(fetchFn, `/api/postups/${id}/photo`, { method: 'POST', body: fd });
}
