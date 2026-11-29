import { desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { json } from '@sveltejs/kit';
import type { ActivityItem } from '$lib/contracts';
import { db } from '$lib/server/db';
import { notification, user } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

/** Requests, joins, approvals, messages, and follows. Signed out is 401. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const actor = alias(user, 'actor');
	const rows = await db
		.select({
			id: notification.id,
			type: notification.type,
			postId: notification.postId,
			body: notification.body,
			createdAt: notification.createdAt,
			readAt: notification.readAt,
			actorName: actor.displayName,
			actorUsername: actor.username,
			actorAvatar: actor.avatarUrl
		})
		.from(notification)
		.leftJoin(actor, eq(notification.actorId, actor.id))
		.where(eq(notification.userId, locals.user.id))
		.orderBy(desc(notification.createdAt))
		.limit(50);
	const items: ActivityItem[] = rows.map((n) => ({
		id: n.id,
		type: n.type,
		postId: n.postId,
		body: n.body,
		createdAt: n.createdAt.toISOString(),
		readAt: n.readAt?.toISOString() ?? null,
		actor: n.actorName || n.actorUsername,
		actorUsername: n.actorUsername,
		actorAvatar: n.actorAvatar
	}));
	return json({ items });
};
