import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { hasSsoAccount } from '$lib/server/oauth';
import { rateLimitSubject, tooMany } from '$lib/server/rate-limit';
import { json } from '@sveltejs/kit';

const MIME: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const MAX = 8 * 1024 * 1024;

export const UPLOAD_UNAVAILABLE = "Photo uploads aren't available yet";

/**
 * Local disk is fine on a hub. A hosted runtime has nowhere durable to put a file until object
 * storage exists, so uploads launch off on Vercel (decision 2026-12-07). UPLOADS_OFF=1 shows the
 * hosted behavior on a hub. The session tells the client, which hides every upload control.
 */
export function uploadsOpen(): boolean {
	if (env.UPLOADS_OFF === '1') return false;
	return !env.VERCEL && !env.VERCEL_ENV;
}

export function uploadUnavailable(): Response | null {
	if (uploadsOpen()) return null;
	return json({ error: UPLOAD_UNAVAILABLE }, { status: 503 });
}

/** Save an uploaded image under static/uploads/<kind>/ and return its public URL (null if none). Throws on bad type/size. */
export async function saveImage(file: FormDataEntryValue | null, kind: 'projects' | 'updates' | 'postups'): Promise<string | null> {
	if (!file || typeof file === 'string' || file.size === 0) return null;
	if (!uploadsOpen()) throw new Error(UPLOAD_UNAVAILABLE);
	const ext = MIME[file.type];
	if (!ext) throw new Error('Use a PNG, JPEG, WebP, GIF or AVIF image');
	if (file.size > MAX) throw new Error('Images can be up to 8 MB');
	const dir = join('static/uploads', kind);
	await mkdir(dir, { recursive: true });
	const name = `${Date.now()}-${randomBytes(6).toString('hex')}.${ext}`;
	await writeFile(join(dir, name), Buffer.from(await file.arrayBuffer()));
	return `/uploads/${kind}/${name}`;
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
