import { json } from '@sveltejs/kit';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

/** Display name for the report screen. No email, no deleted accounts. */
export const GET: RequestHandler = async ({ params }) => {
	const [row] = await db
		.select({ id: user.id, name: sql<string>`coalesce(${user.displayName}, ${user.username})` })
		.from(user)
		.where(and(eq(user.id, params.id), isNull(user.deletedAt)));
	if (!row) return json({ error: 'Not found' }, { status: 404 });
	return json({ id: row.id, name: row.name });
};
