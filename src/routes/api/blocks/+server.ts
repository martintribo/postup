import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { blockUser, unblockUser } from '$lib/server/safety';
import { db } from '$lib/server/db';
import { block, user } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

/** People the signed-in user has blocked. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const rows = await db
		.select({ id: user.id, name: user.displayName, username: user.username })
		.from(block)
		.innerJoin(user, eq(block.blockedId, user.id))
		.where(eq(block.blockerId, locals.user.id));
	return json({
		blocked: rows.map((b) => ({ id: b.id, name: b.name || b.username, username: b.username }))
	});
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const { userId } = await request.json().catch(() => ({}));
	try {
		await blockUser(locals.user.id, String(userId));
		return json({ ok: true });
	} catch (e) {
		return json({ error: (e as Error).message }, { status: 400 });
	}
};

export const DELETE: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const { userId } = await request.json().catch(() => ({}));
	await unblockUser(locals.user.id, String(userId));
	return json({ ok: true });
};
