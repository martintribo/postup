import { createHash, randomBytes } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { MediaUploadTicket, ProjectCover, UpdateMedia } from '$lib/contracts';
import { parseCover } from '$lib/project-cover';
import { db } from '$lib/server/db';
import { mediaUpload } from '$lib/server/db/schema';
import { hasSsoAccount } from '$lib/server/oauth';
import { env } from '$env/dynamic/private';
import { alertUploadsPaused } from '$lib/server/alerts';
import { isAdmin } from '$lib/server/safety';
import { reserveUpload } from './upload-budget';
import { uploadLimits } from './upload-budget-rules';
import {
	checkUploadRequest,
	imageSize,
	isH264,
	kindFromKey,
	MEDIA_TYPES,
	mp4Info,
	parseMediaList,
	sniff,
	stripMetadata,
	type Fail
} from './media-rules';
import {
	deleteObject,
	headObject,
	matchMedia,
	mediaStorage,
	presignPut,
	publicUrl,
	PUT_TTL_SEC,
	putObject,
	r2Config,
	readAll,
	readRange
} from './storage';

/**
 * Update media storage (docs/update-media.md).
 *
 * Production: Cloudflare R2 through its S3 API, when all of R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
 * R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_BASE are set. Files are served from
 * R2_PUBLIC_BASE. A hub (no R2, not on Vercel) keeps files on local disk under static/uploads.
 *
 * Flow: createUpload checks the user, type and size and returns a presigned PUT (5 minutes, single use, exact size) for
 * a random key. The bytes go straight to storage, so Vercel's 4.5 MB body limit never applies.
 * The first time an update or draft uses the URL, verifyMedia checks it: HEAD for size and type,
 * a ranged GET for the magic bytes, then for images a full read that strips EXIF/GPS without
 * re-encoding (written back to the same key), and for videos an H.264 check of the MP4 index.
 */

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const bad = (error: string, status = 400): Fail => ({ error, status });

/**
 * SSO account, storage on, and the daily budgets: per user (50, or 200 for admins) and site-wide
 * (uploads and declared MB). Past the site-wide budget uploads pause for the day and the
 * operator gets one ntfy push.
 */
export async function guardMediaUpload(userId: string, size: number): Promise<Fail | null> {
	if (!(await hasSsoAccount(userId))) return bad('Sign in with Google or Apple to upload', 403);
	if (!mediaStorage()) return bad("Uploads aren't available here yet", 503);
	const limits = uploadLimits(env, await isAdmin(userId));
	const r = await reserveUpload(userId, size, limits);
	if (r.ok) return null;
	if (r.paused) alertUploadsPaused();
	return bad(r.error, r.status);
}

/**
 * Start a direct upload. `origin` is this site's origin, for the hub's local PUT URL. The answer
 * tells the uploader exactly how to send the bytes (method, URL, headers).
 */
export async function createUpload(
	userId: string,
	raw: { filename?: unknown; contentType?: unknown; size?: unknown },
	origin: string
): Promise<MediaUploadTicket | Fail> {
	const checked = checkUploadRequest(raw);
	if ('error' in checked) return checked;
	const guard = await guardMediaUpload(userId, checked.size);
	if (guard) return guard;
	const id = `mu_${randomBytes(12).toString('base64url')}`;
	const key = `media/${randomBytes(18).toString('base64url')}.${checked.rule.ext}`;
	const expires = new Date(Date.now() + PUT_TTL_SEC * 1000);
	const c = r2Config();
	let upload: MediaUploadTicket['upload'];
	let ticketHash: string | null = null;
	if (c) {
		upload = await presignPut(c, key, checked.type, checked.size);
	} else {
		const ticket = randomBytes(24).toString('base64url');
		ticketHash = sha(ticket);
		upload = {
			method: 'PUT',
			url: `${origin}/api/media/put/${id}?ticket=${ticket}`,
			headers: { 'content-type': checked.type }
		};
	}
	await db.insert(mediaUpload).values({
		id,
		userId,
		key,
		kind: checked.rule.kind,
		contentType: checked.type,
		size: checked.size,
		ticketHash
	});
	return {
		id,
		url: publicUrl(key),
		kind: checked.rule.kind,
		upload,
		expiresAt: expires.toISOString()
	};
}

/** Hub only: the local PUT target that stands in for R2's presigned URL. One use, exact size, 5 minutes. */
export async function receiveLocalPut(
	id: string,
	ticket: string,
	request: Request
): Promise<{ url: string } | Fail> {
	if (mediaStorage() !== 'local') return bad('Not found', 404);
	const [row] = await db.select().from(mediaUpload).where(eq(mediaUpload.id, id));
	if (!row || !row.ticketHash || row.ticketHash !== sha(ticket) || row.status !== 'pending')
		return bad('This upload link is not valid', 403);
	if (Date.now() - row.createdAt.getTime() > PUT_TTL_SEC * 1000)
		return bad('This upload link has expired; ask for a new one', 403);
	const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
	if (type !== row.contentType) return bad(`Send content-type: ${row.contentType}`, 400);
	const max = MEDIA_TYPES[row.contentType].max;
	const reader = request.body?.getReader();
	if (!reader) return bad('No file sent');
	const parts: Uint8Array[] = [];
	let n = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		n += value.length;
		if (n > max) {
			await reader.cancel();
			return bad('The file is larger than allowed', 413);
		}
		// Past the declared size: keep draining (so the client gets an answer), store nothing.
		if (n <= row.size) parts.push(value);
	}
	if (n > row.size) return bad(`Send exactly ${row.size} bytes (the size you asked for); got more`, 413);
	if (n < row.size) return bad(`Send exactly ${row.size} bytes (the size you asked for); got ${n}`, 400);
	const bytes = new Uint8Array(n);
	let at = 0;
	for (const p of parts) {
		bytes.set(p, at);
		at += p.length;
	}
	await putObject(row.key, bytes, row.contentType);
	await db.update(mediaUpload).set({ ticketHash: null }).where(eq(mediaUpload.id, id));
	return { url: publicUrl(row.key) };
}

export type VerifiedMedia = {
	url: string;
	kind: 'image' | 'video';
	width: number | null;
	height: number | null;
};

async function reject(id: string, key: string, error: string): Promise<Fail> {
	await db.update(mediaUpload).set({ status: 'rejected', error }).where(eq(mediaUpload.id, id));
	await deleteObject(key);
	return bad(error);
}

/**
 * Check one uploaded file before an update or draft may use it. Only the uploader's own,
 * finished uploads pass. The first check does the work; later ones read the stored result.
 */
export async function verifyMedia(userId: string, url: string): Promise<VerifiedMedia | Fail> {
	const where = matchMedia(url);
	if (!where)
		return bad(
			'Media must be uploaded to PostUp first (request_media_upload, or POST /api/agent/media); other URLs are not accepted'
		);
	const key = where.key;
	if (!where.own) {
		// Another environment's bucket (nonprod showing prod rows): checked when it was uploaded there.
		const [known] = await db
			.select({ width: mediaUpload.width, height: mediaUpload.height })
			.from(mediaUpload)
			.where(eq(mediaUpload.key, key));
		return {
			url: where.url,
			kind: kindFromKey(key),
			width: known?.width ?? null,
			height: known?.height ?? null
		};
	}
	const [row] = await db
		.select()
		.from(mediaUpload)
		.where(and(eq(mediaUpload.key, key), eq(mediaUpload.userId, userId)));
	if (!row) return bad('That media URL is not one of your uploads');
	const done = (w: number | null, h: number | null): VerifiedMedia => ({
		url: publicUrl(key),
		kind: row.kind as 'image' | 'video',
		width: w,
		height: h
	});
	if (row.status === 'ready') return done(row.width, row.height);
	if (row.status === 'rejected') return bad(row.error ?? 'That upload was refused');

	const head = await headObject(key);
	if (!head) return bad('The file has not arrived yet: PUT it to upload.url first, then try again');
	const rule = MEDIA_TYPES[row.contentType];
	if (head.size <= 0) return reject(row.id, key, 'The uploaded file is empty');
	if (head.size > rule.max)
		return reject(
			row.id,
			key,
			rule.kind === 'video' ? 'Videos can be up to 25 MB' : 'Images can be up to 8 MB'
		);
	if (head.type && head.type.split(';')[0].trim().toLowerCase() !== row.contentType)
		return reject(row.id, key, `The file was stored as ${head.type}, not ${row.contentType}`);
	const first = await readRange(key, 0, 64);
	const real = sniff(first);
	if (real !== row.contentType)
		return reject(
			row.id,
			key,
			real
				? `The file is really ${real}, not ${row.contentType}`
				: `The file is not a ${row.contentType} file`
		);

	let width: number | null = null;
	let height: number | null = null;
	let size = head.size;
	if (rule.kind === 'image') {
		const bytes = await readAll(key, head.size);
		const clean = stripMetadata(bytes, row.contentType);
		if ('error' in clean) return reject(row.id, key, clean.error);
		if (clean.changed) {
			await putObject(key, clean.bytes, row.contentType);
			size = clean.bytes.length;
		}
		const dims = imageSize(clean.bytes, row.contentType);
		width = dims?.width ?? null;
		height = dims?.height ?? null;
	} else {
		const info = await mp4Info((o, n) => readRange(key, o, n), head.size);
		if ('error' in info) return reject(row.id, key, info.error);
		if (!isH264(info))
			return reject(
				row.id,
				key,
				`Videos must be H.264 MP4 (this one is ${info.codecs.join(', ') || 'unknown'}). Re-encode with: ffmpeg -i in.mov -c:v libx264 -pix_fmt yuv420p -movflags +faststart out.mp4`
			);
		width = info.width;
		height = info.height;
	}
	await db
		.update(mediaUpload)
		.set({ status: 'ready', width, height, size, readyAt: new Date(), ticketHash: null })
		.where(eq(mediaUpload.id, row.id));
	return done(width, height);
}

/**
 * Turn an update's or draft's raw `media` into checked items. Every URL (and video poster)
 * must be one of the user's own uploads on our storage. Item order is kept.
 */
export async function resolveMediaList(
	userId: string,
	raw: unknown
): Promise<UpdateMedia[] | Fail> {
	const list = parseMediaList(raw);
	if ('error' in list) return list;
	const out: UpdateMedia[] = [];
	for (const item of list) {
		const v = await verifyMedia(userId, item.url);
		if ('error' in v) return { ...v, error: `${v.error} (${item.url.slice(0, 120)})` };
		let poster: string | null = null;
		if (item.poster) {
			if (v.kind !== 'video') return bad('poster is only for videos');
			const p = await verifyMedia(userId, item.poster);
			if ('error' in p) return { ...p, error: `poster: ${p.error}` };
			if (p.kind !== 'image') return bad('A poster must be an image');
			poster = p.url;
		}
		out.push({
			url: v.url,
			kind: v.kind,
			width: v.width,
			height: v.height,
			alt: item.alt,
			...(v.kind === 'video' ? { poster } : {})
		});
	}
	return out;
}

/**
 * A project's cover from a form or an agent: null clears it; otherwise the URL must be one of the
 * user's own image uploads (same check as update media). Size is kept for the placeholder.
 */
export async function resolveCover(userId: string, raw: unknown): Promise<ProjectCover | null | Fail> {
	const c = parseCover(raw);
	if (c === null) return null;
	if ('error' in c) return bad(c.error);
	const v = await verifyMedia(userId, c.url);
	if ('error' in v) return { ...v, error: `cover: ${v.error}` };
	if (v.kind !== 'image') return bad('cover must be an image (use a video’s poster image instead)');
	return { url: v.url, alt: c.alt, width: v.width, height: v.height };
}
