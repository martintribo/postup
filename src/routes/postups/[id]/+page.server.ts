import { fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { post } from '$lib/server/db/schema';
import { getPostup } from '$lib/server/postup-manage';
import { saveImage } from '$lib/server/uploads';
import type { Actions } from './$types';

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
