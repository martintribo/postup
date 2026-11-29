import { json } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { fileReport, isAdmin } from '$lib/server/safety';
import { db } from '$lib/server/db';
import { report } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

/** Open reports. 404 for anyone who is not an admin, same as the admin page. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!(await isAdmin(locals.user?.id))) return json({ error: 'Not found' }, { status: 404 });
	const rows = await db.select().from(report).where(eq(report.status, 'open')).orderBy(desc(report.createdAt)).limit(100);
	return json({
		reports: rows.map((r) => ({
			id: r.id,
			targetType: r.targetType,
			targetId: r.targetId,
			reason: r.reason,
			details: r.details,
			createdAt: r.createdAt.toISOString()
		}))
	});
};

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const b = await request.json().catch(() => ({}));
	try {
		const r = await fileReport({ reporterId: locals.user.id, targetType: b.targetType, targetId: String(b.targetId ?? ''), reason: b.reason, details: b.details });
		return json({ report: { id: r.id } }, { status: 201 });
	} catch (e) {
		return json({ error: (e as Error).message }, { status: 400 });
	}
};
