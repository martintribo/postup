import { error, fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { post, project } from '$lib/server/db/schema';
import { getPostup } from '$lib/server/postup-manage';
import { loadPostupPage, PostupPageError } from '$lib/server/postup-page';
import { saveImage } from '$lib/server/uploads';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	try {
		const page = await loadPostupPage(event);
		// Owner's project picker. The SPA payload (PostupPage) does not include this.
		const mine = page.isOwner
			? await db
					.select({ id: project.id, name: project.name })
					.from(project)
					.where(and(eq(project.userId, event.locals.user!.id), eq(project.active, true)))
					.orderBy(desc(project.updatedAt))
			: [];
		return { ...page, mine };
	} catch (e) {
		if (e instanceof PostupPageError) error(e.status, e.message);
		throw e;
	}
};

export const actions: Actions = {
	/** Mockup #posted "Add a photo of your spot": owner only, optional, after posting. */
	photo: async ({ params, locals, request }) => {
		const id = Number(params.id);
		const p = await getPostup(id);
		if (!p || !locals.user || p.userId !== locals.user.id) return fail(403, { message: 'Only the person who posted can add a photo' });
		try {
			const url = await saveImage((await request.formData()).get('photo'), 'postups');
			if (url) await db.update(post).set({ photoUrl: url }).where(eq(post.id, id));
		} catch (e) {
			return fail(400, { message: (e as Error).message });
		}
		return { photoSaved: true };
	}
};
