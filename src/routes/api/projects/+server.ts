import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { project } from '$lib/server/db/schema';
import { guardUpload, saveImage } from '$lib/server/uploads';
import { requireSso } from '$lib/server/sso';
import { alertActivity, projectText } from '$lib/server/alerts';
import { getUserLocation } from '$lib/server/location';
import { getProjectList } from '$lib/server/project-page';

const KINDS = ['software', 'game', 'art', 'other'];

export const GET: RequestHandler = async (event) => {
	const f = event.url.searchParams.get('filter');
	const filter = f === 'following' || f === 'mine' ? f : 'all';
	const { location } = await getUserLocation(event);
	const list = await getProjectList(filter, event.locals.user?.id ?? null, {
		lat: location.latitude,
		lng: location.longitude
	});
	return json(list);
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) return json({ error: 'Must be logged in' }, { status: 401 });
	const denied = await requireSso(locals.user.id);
	if (denied) return denied;

	const ctype = request.headers.get('content-type') ?? '';
	let name = '';
	let type = 'software';
	let shortDescription = '';
	let description = '';
	let cover: string | null = null;

	if (ctype.includes('multipart/form-data')) {
		const form = await request.formData();
		name = String(form.get('name') ?? '').trim();
		const kind = String(form.get('type') ?? '');
		type = KINDS.includes(kind) ? kind : 'other';
		shortDescription = String(form.get('short') ?? '').trim();
		try {
			const file = form.get('cover');
			if (file && typeof file !== 'string' && file.size > 0) {
				const blocked = await guardUpload(locals.user.id);
				if (blocked) return blocked;
			}
			cover = await saveImage(file, 'projects');
		} catch (e) {
			return json({ error: (e as Error).message }, { status: 400 });
		}
		description = cover ? `![cover](${cover})\n\n${shortDescription}` : shortDescription;
	} else {
		const body = await request.json().catch(() => null);
		if (!body || typeof body !== 'object') return json({ error: 'Body must be JSON' }, { status: 400 });
		const rec = body as { name?: unknown; type?: unknown; shortDescription?: unknown; description?: unknown; short?: unknown };
		name = typeof rec.name === 'string' ? rec.name.trim() : '';
		type = typeof rec.type === 'string' && rec.type ? rec.type : 'software';
		shortDescription = (typeof rec.shortDescription === 'string' ? rec.shortDescription : typeof rec.short === 'string' ? rec.short : '').trim();
		description = (typeof rec.description === 'string' ? rec.description : '').trim();
	}

	if (!name) return json({ error: 'Name is required' }, { status: 400 });
	if (name.length > 80) return json({ error: 'Keep the name under 80 characters' }, { status: 400 });

	const [created] = await db
		.insert(project)
		.values({
			name,
			type,
			shortDescription: shortDescription || name,
			description: description || shortDescription || name,
			userId: locals.user.id
		})
		.returning();
	alertActivity('project', { userId: locals.user.id, username: locals.user.username, text: projectText(created), path: `/projects/${created.id}` });

	return json({ project: created }, { status: 201 });
};
