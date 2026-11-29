import type { Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { post } from '$lib/server/db/schema';
import * as auth from '$lib/server/auth';
import { eq } from 'drizzle-orm';
import { reverseGeocode } from '$lib/server/location';

/**
 * The home screen loads from GET /api/home. Creating a postup is POST /api/postups.
 * These actions stay for location and session only.
 */
export const actions: Actions = {
	delete: async (event) => {
		if (!event.locals.user) {
			return fail(401, { message: 'You must be logged in' });
		}

		const formData = await event.request.formData();
		const postId = formData.get('postId');

		if (!postId || typeof postId !== 'string') {
			return fail(400, { message: 'Invalid post ID' });
		}

		try {
			const [existingPost] = await db.select().from(post).where(eq(post.id, parseInt(postId, 10)));

			if (!existingPost) {
				return fail(404, { message: 'Post not found' });
			}

			if (existingPost.sessionId !== event.locals.session?.id) {
				return fail(403, { message: 'Not authorized to delete this post' });
			}

			await db.delete(post).where(eq(post.id, parseInt(postId, 10)));
			return { ok: true };
		} catch (error) {
			console.error('Error deleting post:', error);
			return fail(500, { message: 'Failed to delete post' });
		}
	},
	setLocation: async (event) => {
		const formData = await event.request.formData();
		const latitude = parseFloat(formData.get('latitude') as string);
		const longitude = parseFloat(formData.get('longitude') as string);

		if (isNaN(latitude) || isNaN(longitude)) {
			return fail(400, { message: 'Invalid coordinates' });
		}

		const geocodeResult = await reverseGeocode(latitude, longitude);
		const cityName = geocodeResult.locality || geocodeResult.neighborhood || geocodeResult.district;
		event.cookies.set(auth.userLocationCookieName, JSON.stringify({ latitude, longitude, city: cityName || undefined }), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: auth.isSecureRequest(event),
			maxAge: 60 * 60 * 24 * 90
		});

		return { locationUpdated: true };
	},
	clearLocation: async (event) => {
		event.cookies.delete(auth.userLocationCookieName, { path: '/' });
		return { locationCleared: true };
	},
	logout: async (event) => {
		if (!event.locals.session) {
			return fail(401);
		}
		await auth.invalidateSession(event.locals.session.id);
		auth.deleteSessionTokenCookie(event);
		return redirect(302, '/');
	}
};
