import { and, eq } from 'drizzle-orm';
import type { ProjectCover } from '$lib/contracts';
import { db } from '$lib/server/db';
import { project } from '$lib/server/db/schema';
import { cleanFields } from '$lib/server/drafts';

type Fail = { error: string; status: number };

/**
 * The owner edits their own project directly (the edit screen, or the draft review for a project
 * that already exists): name, one line, description, active, and the cover. Same checks as an
 * agent's edit draft; a cover must be one of the owner's uploads, and null clears it.
 */
export async function editOwnProject(userId: string, id: number, raw: Record<string, unknown>) {
	const [own] = await db
		.select({ id: project.id })
		.from(project)
		.where(and(eq(project.id, id), eq(project.userId, userId)));
	if (!own) return { error: 'Project not found', status: 404 } as Fail;
	// The type list differs between the new-project form and drafts, so the edit screen leaves it alone.
	const rest = { ...raw };
	delete rest.type;
	const fields = await cleanFields('update', rest, userId, true);
	if ('error' in fields) return fields as Fail;
	if (!Object.keys(fields).length) return { error: 'Nothing to change', status: 400 } as Fail;
	const set: Partial<typeof project.$inferInsert> = { updatedAt: new Date() };
	if ('name' in fields) set.name = fields.name as string;
	if ('shortDescription' in fields) set.shortDescription = fields.shortDescription as string;
	if ('description' in fields) set.description = fields.description as string;
	if ('active' in fields) set.active = fields.active as boolean;
	if ('cover' in fields) set.coverMedia = (fields.cover as ProjectCover | null) ?? null;
	const [updated] = await db.update(project).set(set).where(eq(project.id, id)).returning();
	return { project: updated };
}
