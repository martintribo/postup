/**
 * Projects-area calls. Reads and the post-up mutation are not on the shared
 * client yet (foundation owns `$lib/api/client`). Updates with a pitch go
 * through `postProjectUpdate` when there is no image; an image uses the same
 * endpoint as multipart.
 */
import { ApiError, postProjectUpdate } from '$lib/api/client';
import { cleanPitch, type ProjectUpdate, type ProjectUpdateInput } from '$lib/contracts';
import type { ProjectAttachPayload, ProjectBoardPayload, ProjectListPayload, ProjectPagePayload } from './types';

async function send<T>(fetchFn: typeof fetch, path: string, init?: RequestInit): Promise<T> {
	const headers = new Headers(init?.headers);
	headers.set('accept', 'application/json');
	if (init?.body && !(init.body instanceof FormData) && !headers.has('content-type')) {
		headers.set('content-type', 'application/json');
	}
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

export function getProjects(
	filter: 'all' | 'following' | 'mine',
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
	const body = new FormData();
	body.set('name', input.name);
	body.set('type', input.type);
	body.set('short', input.short);
	if (input.cover) body.set('cover', input.cover);
	return send(fetchFn, '/api/projects', { method: 'POST', body });
}

export function postUpdate(
	projectId: number,
	input: ProjectUpdateInput & { image?: File | null },
	fetchFn: typeof fetch = fetch
): Promise<{ update: ProjectUpdate }> {
	const pitch = cleanPitch(input.pitch);
	if (!pitch.ok) return Promise.reject(new ApiError(400, pitch.error));
	if (input.image && input.image.size > 0) {
		const body = new FormData();
		body.set('pitch', pitch.pitch);
		if (input.notes) body.set('notes', input.notes);
		if (input.title) body.set('title', input.title);
		body.set('image', input.image);
		return send(fetchFn, `/api/projects/${projectId}/updates`, { method: 'POST', body });
	}
	return postProjectUpdate(projectId, { ...input, pitch: pitch.pitch }, fetchFn);
}

export function setProjectFollow(projectId: number, on: boolean, fetchFn: typeof fetch = fetch) {
	return send<{ ok: boolean; following: boolean }>(fetchFn, '/api/follows', {
		method: on ? 'POST' : 'DELETE',
		body: JSON.stringify({ targetType: 'project', targetId: String(projectId) })
	});
}

export function postUpForProject(
	projectId: number,
	input: { placeId: number; when: 'now' | 'earlier'; until: '1h' | '2h' | '3h' },
	fetchFn: typeof fetch = fetch
): Promise<{ post: { id: number }; earlier: boolean }> {
	return send(fetchFn, `/api/projects/${projectId}/postup`, {
		method: 'POST',
		body: JSON.stringify(input)
	});
}
