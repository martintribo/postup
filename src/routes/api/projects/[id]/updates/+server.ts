import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { cleanPitch, type ProjectUpdate } from '$lib/contracts';
import { db } from '$lib/server/db';
import { project, projectStatus } from '$lib/server/db/schema';

/** Owner posts a project update. Pitch is the list line; notes are the body. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Invalid project id' }, { status: 400 });

	const [mine] = await db.select({ id: project.id, userId: project.userId }).from(project).where(eq(project.id, id));
	if (!mine) return json({ error: 'Project not found' }, { status: 404 });
	if (mine.userId !== locals.user.id) return json({ error: 'Only the owner can post updates' }, { status: 403 });

	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
	const pitch = cleanPitch((body as { pitch?: unknown }).pitch);
	if (!pitch.ok) return json({ error: pitch.error }, { status: 400 });
	const notes = typeof (body as { notes?: unknown }).notes === 'string' ? (body as { notes: string }).notes.trim() : '';
	const titleRaw = typeof (body as { title?: unknown }).title === 'string' ? (body as { title: string }).title.trim() : '';

	const now = new Date();
	const [row] = await db
		.insert(projectStatus)
		.values({
			projectId: id,
			pitch: pitch.pitch,
			title: titleRaw || null,
			body: notes,
			occurredAt: now
		})
		.returning();
	await db.update(project).set({ updatedAt: now }).where(eq(project.id, id));

	const update: ProjectUpdate = {
		id: row.id,
		projectId: row.projectId,
		pitch: row.pitch,
		title: row.title,
		body: row.body,
		occurredAt: row.occurredAt.toISOString()
	};
	return json({ update }, { status: 201 });
};
