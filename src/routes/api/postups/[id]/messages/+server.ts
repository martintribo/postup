import { json } from '@sveltejs/kit';
import { flag } from '$lib/flags';
import { listMessages, sendMessage, ChatError } from '$lib/server/chat';
import type { RequestHandler } from './$types';

async function guard(locals: App.Locals, fn: (uid: string) => Promise<Response>) {
	if (!flag('chat')) return json({ error: 'Not found' }, { status: 404 });
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	try {
		return await fn(locals.user.id);
	} catch (e) {
		if (e instanceof ChatError) return json({ error: e.message }, { status: e.status });
		throw e;
	}
}

/** Polling endpoint (?after=<id>); SSE/realtime can replace it without changing the client contract. */
export const GET: RequestHandler = ({ params, locals, url }) =>
	guard(locals, async (uid) => json(await listMessages(Number(params.id), uid, Number(url.searchParams.get('after') || 0))));

export const POST: RequestHandler = ({ params, locals, request }) =>
	guard(locals, async (uid) => {
		const body = await request.json().catch(() => ({}));
		const row = await sendMessage(Number(params.id), uid, body?.body);
		const postId = Number(params.id);
		const who = locals.user?.displayName || locals.user?.username || 'Someone';
		// One Activity row per reply, for everyone else in the chat. [M1031-draft]
		const thread = await listMessages(postId, uid);
		const preview = row.body.length > 80 ? `${row.body.slice(0, 79)}…` : row.body;
		const { notify } = await import('$lib/server/notify');
		await Promise.all(
			thread.members
				.filter((m) => m.id && m.id !== uid)
				.map((m) => notify({ userId: m.id as string, type: 'message', postId, actorId: uid, body: `${who}: ${preview}` }))
		);
		return json(
			{
				message: {
					id: row.id,
					userId: row.userId,
					name: who,
					avatarUrl: locals.user?.avatarUrl ?? null,
					body: row.body,
					createdAt: row.createdAt.toISOString()
				}
			},
			{ status: 201 }
		);
	});
