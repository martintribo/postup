import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { post } from '$lib/server/db/schema';
import { getPostup, ManageError } from '$lib/server/postup-manage';
import { guardUpload, saveImage } from '$lib/server/uploads';

/** Optional spot photo after posting or while editing. Owner only, live postup only. */
export const POST: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) return json({ error: 'Sign in first' }, { status: 401 });
	const id = Number(params.id);
	try {
		const p = await getPostup(id);
		if (!p) throw new ManageError(404, 'Postup not found');
		if (p.userId !== locals.user.id) throw new ManageError(403, 'Only the person who posted can change this');
		if (p.state !== 'live') throw new ManageError(409, 'This postup has ended');
		const blocked = await guardUpload(locals.user.id);
		if (blocked) return blocked;
		const fd = await request.formData();
		const photoUrl = await saveImage(fd.get('photo'), 'postups');
		if (!photoUrl) return json({ error: 'Choose a photo' }, { status: 400 });
		await db.update(post).set({ photoUrl }).where(and(eq(post.id, id), eq(post.userId, locals.user.id)));
		return json({ photoUrl });
	} catch (e) {
		if (e instanceof ManageError) return json({ error: e.message }, { status: e.status });
		if (e instanceof Error && /PNG|8 MB|image/i.test(e.message)) return json({ error: e.message }, { status: 400 });
		throw e;
	}
};
