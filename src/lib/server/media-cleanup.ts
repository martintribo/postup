import { sql } from 'drizzle-orm';
import { query } from '$lib/server/db/rows';
import { deleteObject } from './storage';

/**
 * Daily (cron/daily-summary): delete uploads nobody uses, files and rows.
 *  - pending after 24 hours: the URL was never attached to an update or draft;
 *  - rejected: verifyMedia refused the file;
 *  - ready for 7+ days but not used by a published update or a pending or applied draft (for
 *    example only by rejected or withdrawn drafts).
 * A file counts as used when its key appears in project_status.media, a project's cover, or a live draft's payload.
 */
export async function cleanupMedia(): Promise<{ deleted: number; bytes: number }> {
	const rows = await query<{ id: string; key: string; size: number | string }>(sql`
		select mu.id, mu.key, mu.size from media_upload mu
		where (mu.status = 'pending' and mu.created_at < now() - interval '24 hours')
			or mu.status = 'rejected'
			or (mu.status = 'ready' and mu.created_at < now() - interval '7 days'
				and not exists (select 1 from project_status ps where ps.media is not null and position(mu.key in ps.media::text) > 0)
				and not exists (select 1 from project_change pc where pc.status in ('pending', 'applied', 'published') and position(mu.key in pc.payload::text) > 0)
				and not exists (select 1 from project p where p.cover_media is not null and position(mu.key in p.cover_media::text) > 0))
		limit 2000`);
	let deleted = 0;
	let bytes = 0;
	for (const r of rows) {
		try {
			await deleteObject(r.key);
			await query(sql`delete from media_upload where id = ${r.id}`);
			deleted++;
			bytes += Number(r.size) || 0;
		} catch (err) {
			console.error(
				'media cleanup failed for one file',
				String((err as Error)?.message ?? err).slice(0, 200)
			);
		}
	}
	return { deleted, bytes };
}

/** Bytes held by uploads we still have rows for (the daily summary's "stored"). */
export async function mediaBytesStored(): Promise<number> {
	const [row] = await query<{ b: number | string | null }>(
		sql`select coalesce(sum(size), 0)::bigint as b from media_upload where status <> 'rejected'`
	);
	return Number(row?.b ?? 0);
}
