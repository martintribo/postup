import { randomBytes } from 'node:crypto';
import { hasSsoAccount } from '$lib/server/oauth';
import { rateLimitSubject, tooMany } from '$lib/server/rate-limit';
import { json } from '@sveltejs/kit';
import { sniff, stripMetadata } from './media-rules';
import { mediaStorage, publicUrl, putObject } from './storage';

const MIME: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const MAX = 8 * 1024 * 1024;

export const UPLOAD_UNAVAILABLE = "Photo uploads aren't available yet";

/**
 * Uploads are on where a file has somewhere durable to go: Cloudflare R2 when its five env vars
 * are set (storage.ts), or local disk on a hub. A hosted runtime without R2 stays off. UPLOADS_OFF=1
 * shows the hosted-without-storage behavior on a hub. The session tells the client, which hides
 * every upload control when this is false.
 */
export function uploadsOpen(): boolean {
	return mediaStorage() !== null;
}

export function uploadUnavailable(): Response | null {
	if (uploadsOpen()) return null;
	return json({ error: UPLOAD_UNAVAILABLE }, { status: 503 });
}

/**
 * Save a form-posted image (covers, postup photos, the update form's single image) and return its
 * public URL (null if none). The bytes must really be the declared type, and photo metadata
 * (EXIF/GPS) is removed. Throws on bad type/size. Bigger files and videos use direct uploads (media.ts).
 */
export async function saveImage(file: FormDataEntryValue | null, kind: 'projects' | 'updates' | 'postups'): Promise<string | null> {
	if (!file || typeof file === 'string' || file.size === 0) return null;
	if (!uploadsOpen()) throw new Error(UPLOAD_UNAVAILABLE);
	const ext = MIME[file.type];
	if (!ext) throw new Error('Use a PNG, JPEG, WebP, GIF or AVIF image');
	if (file.size > MAX) throw new Error('Images can be up to 8 MB');
	const raw = new Uint8Array(await file.arrayBuffer());
	if (sniff(raw) !== file.type) throw new Error('That file is not really a PNG, JPEG, WebP, GIF or AVIF image');
	const clean = stripMetadata(raw, file.type);
	if ('error' in clean) throw new Error(clean.error);
	const key = `${kind}/${Date.now()}-${randomBytes(6).toString('hex')}.${ext}`;
	await putObject(key, clean.bytes, file.type);
	return publicUrl(key);
}

/** SSO account plus 20 images a day. Returns a response when the upload must stop. */
export async function guardUpload(userId: string | null | undefined): Promise<Response | null> {
	if (!userId || !(await hasSsoAccount(userId))) return json({ error: 'Sign in with Google or Apple' }, { status: 403 });
	const closed = uploadUnavailable();
	if (closed) return closed;
	const gate = await rateLimitSubject('upload.image', userId);
	if (!gate.ok) return tooMany(gate.retryAfterSec, 'Too many uploads');
	return null;
}
