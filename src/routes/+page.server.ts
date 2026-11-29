import type { Actions } from './$types';
import { superValidate } from 'sveltekit-superforms/server';
import { zod4 } from 'sveltekit-superforms/adapters';
import { z } from 'zod';
import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { post } from '$lib/server/db/schema';
import * as auth from '$lib/server/auth';
import { eq } from 'drizzle-orm';
import { reverseGeocode } from '$lib/server/location';
import { config } from '$lib/config';
import { computeEndsAt, upsertGooglePlace } from '$lib/server/postups';

const postSchema = z.object({
	activity: z.string().min(1, 'Activity is required'),
	goals: z.string().optional(),
	location: z.string().min(1, 'Location is required'),
	latitude: z.number(),
	longitude: z.number(),
	hours: z.number().int().min(1, 'Hours must be at least 1').max(24, 'Hours cannot exceed 24'),
	projectId: z.number().int().optional(),
	placeId: z.number().int().optional(),
	googlePlaceId: z.string().optional()
});

/**
 * The home screen loads from GET /api/home. These actions stay so the existing
 * e2e suite can still POST /?/create. The screen itself does not use them.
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
	create: async (event) => {
		if (!event.locals.user) {
			return fail(401, { message: 'You must be logged in to post up' });
		}

		const form = await superValidate(event.request, zod4(postSchema));
		if (!form.valid) return fail(400, { form });

		try {
			const geocodeResult = await reverseGeocode(form.data.latitude, form.data.longitude);

			let placeId = form.data.placeId ?? null;
			if (!placeId && form.data.googlePlaceId) {
				placeId = await upsertGooglePlace(
					{ googlePlaceId: form.data.googlePlaceId, name: form.data.location, latitude: form.data.latitude, longitude: form.data.longitude },
					event.locals.user!.id
				);
			}
			const startTime = new Date();
			const result = await db
				.insert(post)
				.values({
					userId: event.locals.user!.id,
					joinMode: config.defaultJoinMode,
					placeId,
					projectId: form.data.projectId ?? null,
					startTime,
					endsAt: computeEndsAt(startTime, form.data.hours),
					name: event.locals.user!.username,
					activity: form.data.activity,
					goals: form.data.goals || null,
					location: form.data.location,
					latitude: form.data.latitude,
					longitude: form.data.longitude,
					hours: form.data.hours,
					neighborhood: geocodeResult.neighborhood,
					locality: geocodeResult.locality,
					district: geocodeResult.district,
					sessionId: event.locals.session?.id
				})
				.returning();

			return { form, createdId: result[0]?.id ?? null };
		} catch (error) {
			console.error('Error creating post:', error);
			return fail(500, { form, message: 'Failed to create post' });
		}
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
