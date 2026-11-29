/**
 * Typed API client. Paths are relative (`/api/...`) so the native shell can
 * rebase them. Pass SvelteKit's `fetch` from a load function during SSR.
 */
import {
	cleanPitch,
	type FollowTarget,
	type MePayload,
	type PostupPage,
	type ProjectUpdate,
	type ProjectUpdateInput,
	type SessionPayload
} from '$lib/contracts';

export class ApiError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
		this.name = 'ApiError';
	}
}

async function send<T>(fetchFn: typeof fetch, path: string, init?: RequestInit): Promise<T> {
	const headers = new Headers(init?.headers);
	headers.set('accept', 'application/json');
	if (init?.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
	const res = await fetchFn(path, { ...init, headers });
	if (!res.ok) {
		let message = res.statusText || 'Request failed';
		try {
			const body = (await res.json()) as { error?: unknown };
			if (typeof body?.error === 'string') message = body.error;
		} catch {
			/* non-JSON error body */
		}
		throw new ApiError(res.status, message);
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
