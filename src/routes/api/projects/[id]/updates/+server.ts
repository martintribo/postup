import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { cleanPitch, type ProjectUpdate, type UpdateMedia } from '$lib/contracts';
import { db } from '$lib/server/db';
import { project, projectStatus } from '$lib/server/db/schema';
import { alertActivity } from '$lib/server/alerts';

/**
 * Owner posts a project update. Pitch is the list line; notes are the tweet text (body).
 * JSON may also carry `article` (markdown behind "Read more") and `media`: up to 4 URLs from
 * direct uploads (POST /api/media/uploads), each checked before it is used. The older multipart
 * form with one `image` still works.
 */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) return json({ error: 'Sign in required' }, { status: 401 });
	const { requireSso } = await import('$lib/server/sso');
	const denied = await requireSso(locals.user.id);
	if (denied) return denied;
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) return json({ error: 'Invalid project id' }, { status: 400 });

	const [mine] = await db.select({ id: project.id, userId: project.userId }).from(project).where(eq(project.id, id));
	if (!mine) return json({ error: 'Project not found' }, { status: 404 });
	if (mine.userId !== locals.user.id) return json({ error: 'Only the owner can post updates' }, { status: 403 });

	const ctype = request.headers.get('content-type') ?? '';
	let pitchRaw: unknown;
	let notes = '';
	let titleRaw = '';
	let articleRaw = '';
	let mediaRaw: unknown = undefined;
	let image: FormDataEntryValue | null = null;
	if (ctype.includes('multipart/form-data')) {
		const form = await request.formData();
		pitchRaw = form.get('pitch');
		notes = String(form.get('notes') ?? '').trim();
		titleRaw = String(form.get('title') ?? '').trim();
		image = form.get('image');
	} else {
		const body = await request.json().catch(() => null);
		if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
		pitchRaw = (body as { pitch?: unknown }).pitch;
		notes = typeof (body as { notes?: unknown }).notes === 'string' ? (body as { notes: string }).notes.trim() : '';
		titleRaw = typeof (body as { title?: unknown }).title === 'string' ? (body as { title: string }).title.trim() : '';
		const b = body as { article?: unknown; media?: unknown };
		articleRaw = typeof b.article === 'string' ? b.article.trim() : '';
		mediaRaw = b.media;
	}
	if (articleRaw.length > 20000) return json({ error: 'The article is too long' }, { status: 400 });
	let media: UpdateMedia[] = [];
	if (mediaRaw !== undefined && mediaRaw !== null) {
		const { resolveMediaList } = await import('$lib/server/media');
		const resolved = await resolveMediaList(locals.user.id, mediaRaw);
		if ('error' in resolved) return json({ error: resolved.error }, { status: resolved.status });
		media = resolved;
	}
	const pitch = cleanPitch(pitchRaw);
	if (!pitch.ok) return json({ error: pitch.error }, { status: 400 });
	let imgUrl: string | null = null;
	try {
		const { guardUpload, saveImage } = await import('$lib/server/uploads');
		if (image && typeof image !== 'string' && image.size > 0) {
			const blocked = await guardUpload(locals.user.id);
			if (blocked) return blocked;
		}
		imgUrl = await saveImage(image, 'updates');
	} catch (e) {
		return json({ error: (e as Error).message }, { status: 400 });
	}
	if (imgUrl) media = [{ url: imgUrl, kind: 'image' as const, alt: null }, ...media].slice(0, 4);
	const notesBody = notes;

	const now = new Date();
	const [row] = await db
		.insert(projectStatus)
		.values({
			projectId: id,
			pitch: pitch.pitch,
			title: titleRaw || null,
			body: notesBody,
			media: media.length ? media : null,
			article: articleRaw || null,
			occurredAt: now
		})
		.returning();
	await db.update(project).set({ updatedAt: now }).where(eq(project.id, id));
	alertActivity('update', { userId: locals.user.id });

	const update: ProjectUpdate = {
		id: row.id,
		projectId: row.projectId,
		pitch: row.pitch,
		title: row.title,
		body: row.body,
		media: row.media ?? [],
		article: row.article,
		occurredAt: row.occurredAt.toISOString()
	};
	return json({ update }, { status: 201 });
};
