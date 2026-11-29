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
	type HostLive,
	type MePayload,
	type NearbyPayload,
	type NearbyPlace,
	type PlaceInput,
	type PostupDetail,
	type PostupPage,
	type PostupPatch,
	type ProjectUpdate,
	type ProjectUpdateInput,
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

export function getSession(fetchFn: typeof fetch = fetch): Promise<SessionPayload> {
	return send(fetchFn, '/api/session');
}

export function getMe(fetchFn: typeof fetch = fetch): Promise<MePayload> {
	return send(fetchFn, '/api/me');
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

export function postProjectUpdate(
	projectId: number,
	input: ProjectUpdateInput,
	fetchFn: typeof fetch = fetch
): Promise<{ update: ProjectUpdate }> {
	const pitch = cleanPitch(input.pitch);
	if (!pitch.ok) return Promise.reject(new ApiError(400, pitch.error));
	return send(fetchFn, `/api/projects/${projectId}/updates`, {
		method: 'POST',
		body: JSON.stringify({ ...input, pitch: pitch.pitch })
	});
}

/** Cafes near a point. The post screen sorts them and lets the poster pick. */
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
