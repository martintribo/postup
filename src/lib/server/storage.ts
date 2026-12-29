import { mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { AwsClient } from 'aws4fetch';
import { env } from '$env/dynamic/private';
import { matchMediaUrl, parseBases, type MediaUrl } from './media-rules';

/**
 * File storage for uploads: Cloudflare R2 through its S3 API when all of R2_ACCOUNT_ID,
 * R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_BASE are set (served from
 * R2_PUBLIC_BASE), otherwise local disk under static/uploads on a hub. No database here.
 */

/** How long a presigned PUT stays valid. Short, because each one is single-use and size-bound anyway. */
export const PUT_TTL_SEC = 300;
const STATIC = 'static/uploads';

export type R2Config = {
	accountId: string;
	accessKeyId: string;
	secretAccessKey: string;
	bucket: string;
	publicBase: string;
};

export function r2Config(): R2Config | null {
	const c = {
		accountId: env.R2_ACCOUNT_ID ?? '',
		accessKeyId: env.R2_ACCESS_KEY_ID ?? '',
		secretAccessKey: env.R2_SECRET_ACCESS_KEY ?? '',
		bucket: env.R2_BUCKET ?? '',
		publicBase: (env.R2_PUBLIC_BASE ?? '').replace(/\/+$/, '')
	};
	return Object.values(c).every(Boolean) ? c : null;
}

/** Where uploads go: R2 when configured, local disk on a hub, nowhere on a hosted runtime without R2. */
export function mediaStorage(): 'r2' | 'local' | null {
	if (env.UPLOADS_OFF === '1') return null;
	if (r2Config()) return 'r2';
	return !env.VERCEL && !env.VERCEL_ENV ? 'local' : null;
}

let client: { key: string; aws: AwsClient } | null = null;
export function aws(c: R2Config) {
	const key = `${c.accessKeyId}:${c.secretAccessKey}`;
	if (client?.key !== key)
		client = {
			key,
			aws: new AwsClient({
				accessKeyId: c.accessKeyId,
				secretAccessKey: c.secretAccessKey,
				service: 's3',
				region: 'auto'
			})
		};
	return client.aws;
}
export const objectUrl = (c: R2Config, key: string) =>
	`https://${c.accountId}.r2.cloudflarestorage.com/${encodeURIComponent(c.bucket)}/${key}`;

/**
 * A presigned PUT (PUT_TTL_SEC) for one key. Signed headers, which R2 enforces: the content type,
 * the exact content-length (a bigger or smaller body gets 403), and if-none-match: * (the key can
 * be written once; a second PUT gets 412). The uploader must send exactly `headers`; browsers set
 * content-length themselves.
 */
export async function presignPut(
	c: R2Config,
	key: string,
	contentType: string,
	size: number
): Promise<{ method: 'PUT'; url: string; headers: Record<string, string> }> {
	const url = new URL(objectUrl(c, key));
	url.searchParams.set('X-Amz-Expires', String(PUT_TTL_SEC));
	const headers = { 'content-type': contentType, 'content-length': String(size), 'if-none-match': '*' };
	const signed = await aws(c).sign(url.toString(), { method: 'PUT', headers, aws: { signQuery: true, allHeaders: true } });
	return { method: 'PUT', url: signed.url, headers };
}

export function publicUrl(key: string): string {
	const c = r2Config();
	return c ? `${c.publicBase}/${key}` : `/uploads/${key}`;
}

/** Where one of our media URLs lives: this environment's storage (own), or a read-only base (R2_READ_BASES). */
export function matchMedia(url: string): MediaUrl | null {
	const c = r2Config();
	return matchMediaUrl(url, c?.publicBase ?? null, c ? parseBases(env.R2_READ_BASES) : []);
}

const localPath = (key: string) => join(STATIC, key);

/** Server-side write (saveImage, and the metadata-stripped copy). Not limited by request bodies. */
export async function putObject(
	key: string,
	bytes: Uint8Array,
	contentType: string
): Promise<void> {
	const c = r2Config();
	if (c) {
		const res = await aws(c).fetch(objectUrl(c, key), {
			method: 'PUT',
			body: bytes as unknown as BodyInit,
			headers: {
				'content-type': contentType,
				'cache-control': 'public, max-age=31536000, immutable'
			}
		});
		if (!res.ok) throw new Error(`Storage refused the file (${res.status})`);
		return;
	}
	await mkdir(dirname(localPath(key)), { recursive: true });
	await writeFile(localPath(key), bytes);
}

export async function headObject(
	key: string
): Promise<{ size: number; type: string | null } | null> {
	const c = r2Config();
	if (c) {
		const res = await aws(c).fetch(objectUrl(c, key), { method: 'HEAD' });
		if (res.status === 404) return null;
		if (!res.ok) throw new Error(`Storage HEAD failed (${res.status})`);
		return {
			size: Number(res.headers.get('content-length') ?? -1),
			type: res.headers.get('content-type')
		};
	}
	try {
		const s = await stat(localPath(key));
		return { size: s.size, type: null };
	} catch {
		return null;
	}
}

export async function readRange(key: string, offset: number, length: number): Promise<Uint8Array> {
	const c = r2Config();
	if (c) {
		const res = await aws(c).fetch(objectUrl(c, key), {
			headers: { range: `bytes=${offset}-${offset + length - 1}` }
		});
		if (!res.ok) throw new Error(`Storage GET failed (${res.status})`);
		return new Uint8Array(await res.arrayBuffer());
	}
	const fh = await open(localPath(key), 'r');
	try {
		const buf = new Uint8Array(length);
		const { bytesRead } = await fh.read(buf, 0, length, offset);
		return buf.subarray(0, bytesRead);
	} finally {
		await fh.close();
	}
}

export async function readAll(key: string, size: number): Promise<Uint8Array> {
	if (!r2Config()) return new Uint8Array(await readFile(localPath(key)));
	return readRange(key, 0, size);
}

export async function deleteObject(key: string): Promise<void> {
	const c = r2Config();
	if (c) {
		await aws(c)
			.fetch(objectUrl(c, key), { method: 'DELETE' })
			.catch(() => undefined);
		return;
	}
	await rm(localPath(key), { force: true });
}
