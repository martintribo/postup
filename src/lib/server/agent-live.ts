import { eq } from 'drizzle-orm';
import { cleanPitch } from '$lib/contracts';
import { db } from '$lib/server/db';
import { project, projectStatus } from '$lib/server/db/schema';
import { saveImage } from '$lib/server/uploads';
import { alertActivity, projectText, updateText } from '$lib/server/alerts';

const ALLOWED_TYPES = new Set(['software', 'art', 'writing', 'business', 'activities']);

/** Put a cover markdown image first, replacing one that is already there. */
export function descriptionWithCover(description: string, url: string): string {
	const img = `![cover](${url})`;
	if (/!\[[^\]]*\]\([^)\s]+\)/.test(description)) {
		return description.replace(/!\[[^\]]*\]\([^)\s]+\)/, img);
	}
	const rest = description.trim();
	return rest ? `${img}\n\n${rest}` : img;
}

/** Notes plus an optional image, stored the same way the person-facing update route stores them. */
export function notesWithImage(notes: string, imageUrl: string | null): string {
	return [notes.trim(), imageUrl ? `![](${imageUrl})` : ''].filter(Boolean).join('\n\n');
}

type Fail = { error: string; status: 400 | 404 };

export async function createLiveProject(input: {
	userId: string;
	name: string;
	type: string;
	shortDescription: string;
	description: string;
	cover: FormDataEntryValue | null;
}): Promise<{ project: typeof project.$inferSelect; cover: string | null; live: true } | Fail> {
	const name = input.name.trim();
	if (!name) return { error: 'name is required', status: 400 };
	if (name.length > 80) return { error: 'Keep the name under 80 characters', status: 400 };
	const type = ALLOWED_TYPES.has(input.type) ? input.type : 'software';
	const shortDescription = input.shortDescription.trim() || name;
	let description = input.description.trim() || shortDescription;
	let coverUrl: string | null = null;
	try {
		coverUrl = await saveImage(input.cover, 'projects');
	} catch (e) {
		return { error: (e as Error).message, status: 400 };
	}
	if (coverUrl) description = descriptionWithCover(description, coverUrl);
	const now = new Date();
	const [created] = await db
		.insert(project)
		.values({
			name,
			type,
			shortDescription,
			description,
			userId: input.userId,
			updatedAt: now
		})
		.returning();
	alertActivity('project', { userId: input.userId, text: projectText(created), path: `/projects/${created.id}` });
	return { project: created, cover: coverUrl, live: true };
}

export async function setLiveCover(
	userId: string,
	projectId: number,
	file: FormDataEntryValue | null
): Promise<{ project: typeof project.$inferSelect; cover: string; live: true } | Fail> {
	const [target] = await db.select().from(project).where(eq(project.id, projectId));
	if (!target || target.userId !== userId) {
		return { error: 'Project not found or not owned by user', status: 404 };
	}
	const { guardUpload } = await import('$lib/server/uploads');
	const blocked = await guardUpload(userId);
	if (blocked) {
		const body = (await blocked.json()) as { error?: string };
		return { error: body.error || 'Upload blocked', status: blocked.status };
	}
	let coverUrl: string | null;
	try {
		coverUrl = await saveImage(file, 'projects');
	} catch (e) {
		return { error: (e as Error).message, status: 400 };
	}
	if (!coverUrl) return { error: 'cover image is required', status: 400 };
	const now = new Date();
	const [updated] = await db
		.update(project)
		.set({ description: descriptionWithCover(target.description, coverUrl), updatedAt: now })
		.where(eq(project.id, projectId))
		.returning();
	return { project: updated, cover: coverUrl, live: true };
}

export async function postLiveUpdate(input: {
	userId: string;
	projectId: number;
	pitchRaw: unknown;
	notes: string;
	title: string;
	image: FormDataEntryValue | null;
}): Promise<
	| {
			live: true;
			update: {
				id: number;
				projectId: number;
				pitch: string;
				title: string | null;
				body: string;
				image: string | null;
				occurredAt: string;
			};
	  }
	| Fail
> {
	const [target] = await db
		.select({ id: project.id, userId: project.userId })
		.from(project)
		.where(eq(project.id, input.projectId));
	if (!target || target.userId !== input.userId) {
		return { error: 'Project not found or not owned by user', status: 404 };
	}
	const pitch = cleanPitch(input.pitchRaw);
	if (!pitch.ok) return { error: pitch.error, status: 400 };
	let imageUrl: string | null = null;
	try {
		imageUrl = await saveImage(input.image, 'updates');
	} catch (e) {
		return { error: (e as Error).message, status: 400 };
	}
	const now = new Date();
	const body = notesWithImage(input.notes, imageUrl);
	const [row] = await db
		.insert(projectStatus)
		.values({
			projectId: input.projectId,
			pitch: pitch.pitch,
			title: input.title.trim() || null,
			body,
			occurredAt: now
		})
		.returning();
	await db.update(project).set({ updatedAt: now }).where(eq(project.id, input.projectId));
	alertActivity('update', { userId: input.userId, text: updateText(row), path: `/projects/${input.projectId}` });
	return {
		live: true,
		update: {
			id: row.id,
			projectId: row.projectId,
			pitch: row.pitch ?? pitch.pitch,
			title: row.title,
			body: row.body,
			image: imageUrl,
			occurredAt: row.occurredAt.toISOString()
		}
	};
}
