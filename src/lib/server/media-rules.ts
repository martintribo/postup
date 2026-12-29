/**
 * Pure rules for update media (no I/O): which types and sizes are allowed, what the bytes really
 * are (magic bytes), image and video dimensions, and lossless removal of photo metadata
 * (EXIF/GPS, XMP, text chunks). Used by src/lib/server/media.ts and saveImage in uploads.ts.
 */

export type MediaKind = 'image' | 'video';
export type MediaType = {
	ext: string;
	kind: MediaKind;
	max: number;
};

const MB = 1024 * 1024;
export const IMAGE_MAX = 8 * MB;
export const VIDEO_MAX = 25 * MB;

export const MEDIA_TYPES: Record<string, MediaType> = {
	'image/png': { ext: 'png', kind: 'image', max: IMAGE_MAX },
	'image/jpeg': { ext: 'jpg', kind: 'image', max: IMAGE_MAX },
	'image/webp': { ext: 'webp', kind: 'image', max: IMAGE_MAX },
	'image/gif': { ext: 'gif', kind: 'image', max: IMAGE_MAX },
	'image/avif': { ext: 'avif', kind: 'image', max: IMAGE_MAX },
	'video/mp4': { ext: 'mp4', kind: 'video', max: VIDEO_MAX }
};

export const TYPE_HELP =
	'Use a PNG, JPEG, WebP, GIF or AVIF image (up to 8 MB) or an MP4 video (H.264, up to 25 MB)';

export type Fail = { error: string; status: number };
const bad = (error: string, status = 400): Fail => ({ error, status });

/** Check what an uploader says it will send. */
export function checkUploadRequest(raw: {
	contentType?: unknown;
	size?: unknown;
	filename?: unknown;
}): { type: string; rule: MediaType; size: number } | Fail {
	let type = typeof raw.contentType === 'string' ? raw.contentType.trim().toLowerCase() : '';
	if (type === 'image/jpg') type = 'image/jpeg';
	if (!type && typeof raw.filename === 'string') type = typeFromName(raw.filename) ?? '';
	const rule = MEDIA_TYPES[type];
	if (!rule) return bad(TYPE_HELP);
	const size = Number(raw.size);
	if (!Number.isInteger(size) || size <= 0) return bad('size (bytes) is required');
	if (size > rule.max)
		return bad(
			rule.kind === 'video' ? 'Videos can be up to 25 MB' : 'Images can be up to 8 MB',
			413
		);
	return { type, rule, size };
}

export function typeFromName(name: string): string | null {
	const ext = name.toLowerCase().split('.').pop() ?? '';
	const by: Record<string, string> = {
		png: 'image/png',
		jpg: 'image/jpeg',
		jpeg: 'image/jpeg',
		webp: 'image/webp',
		gif: 'image/gif',
		avif: 'image/avif',
		mp4: 'video/mp4',
		m4v: 'video/mp4'
	};
	return by[ext] ?? null;
}

const ascii = (b: Uint8Array, at: number, n: number) =>
	String.fromCharCode(...b.subarray(at, at + n));
const u16be = (b: Uint8Array, at: number) => (b[at] << 8) | b[at + 1];
const u16le = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32be = (b: Uint8Array, at: number) =>
	((b[at] << 24) >>> 0) + (b[at + 1] << 16) + (b[at + 2] << 8) + b[at + 3];
const u24le = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16);

/** What the first bytes say the file is (null when it is none of ours). 32 bytes are enough. */
export function sniff(b: Uint8Array): string | null {
	if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' && b[4] === 0x0d && b[5] === 0x0a)
		return 'image/png';
	if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
	if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a'))
		return 'image/gif';
	if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'image/webp';
	if (b.length >= 12 && ascii(b, 4, 4) === 'ftyp') {
		const brands = [ascii(b, 8, 4)];
		const size = Math.min(u32be(b, 0), b.length);
		for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(b, i, 4));
		if (brands.some((x) => x === 'avif' || x === 'avis')) return 'image/avif';
		if (
			brands.some((x) =>
				[
					'isom',
					'iso2',
					'iso4',
					'iso5',
					'iso6',
					'mp41',
					'mp42',
					'avc1',
					'M4V ',
					'dash',
					'MSNV'
				].includes(x)
			)
		)
			return 'video/mp4';
		return null;
	}
	return null;
}

export type Size = { width: number; height: number };

/** Pixel size from an image's header, after EXIF rotation for JPEG. Null when the header can't be read. */
export function imageSize(b: Uint8Array, type: string): Size | null {
	try {
		if (type === 'image/png')
			return b.length >= 24 ? { width: u32be(b, 16), height: u32be(b, 20) } : null;
		if (type === 'image/gif')
			return b.length >= 10 ? { width: u16le(b, 6), height: u16le(b, 8) } : null;
		if (type === 'image/webp') return webpSize(b);
		if (type === 'image/jpeg') return jpegSize(b);
		if (type === 'image/avif') return avifSize(b);
	} catch {
		return null;
	}
	return null;
}

function webpSize(b: Uint8Array): Size | null {
	const chunk = ascii(b, 12, 4);
	if (chunk === 'VP8X') return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
	if (chunk === 'VP8 ') return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
	if (chunk === 'VP8L') {
		const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
		return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
	}
	return null;
}

function jpegSize(b: Uint8Array): Size | null {
	let orientation = 1;
	let i = 2;
	while (i + 4 <= b.length) {
		if (b[i] !== 0xff) return null;
		const marker = b[i + 1];
		if (marker === 0xff) {
			i++;
			continue;
		}
		if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
			i += 2;
			continue;
		}
		const len = u16be(b, i + 2);
		if (marker === 0xe1 && ascii(b, i + 4, 4) === 'Exif')
			orientation = exifOrientation(b.subarray(i + 10, i + 2 + len)) ?? orientation;
		const sof =
			marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
		if (sof) {
			const height = u16be(b, i + 5);
			const width = u16be(b, i + 7);
			return orientation >= 5 && orientation <= 8
				? { width: height, height: width }
				: { width, height };
		}
		i += 2 + len;
	}
	return null;
}

/** IFD0 Orientation (tag 0x0112) from a TIFF block (the bytes after "Exif\0\0"). */
export function exifOrientation(t: Uint8Array): number | null {
	if (t.length < 8) return null;
	const le = t[0] === 0x49 && t[1] === 0x49;
	if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
	const r16 = (at: number) => (le ? t[at] | (t[at + 1] << 8) : (t[at] << 8) | t[at + 1]);
	const r32 = (at: number) =>
		le ? (t[at] | (t[at + 1] << 8) | (t[at + 2] << 16) | (t[at + 3] << 24)) >>> 0 : u32be(t, at);
	const ifd = r32(4);
	if (ifd + 2 > t.length) return null;
	const n = r16(ifd);
	for (let k = 0; k < n; k++) {
		const e = ifd + 2 + k * 12;
		if (e + 12 > t.length) return null;
		if (r16(e) === 0x0112) {
			const v = r16(e + 8);
			return v >= 1 && v <= 8 ? v : null;
		}
	}
	return null;
}

/** ISOBMFF boxes inside [start, end). */
function* boxes(
	b: Uint8Array,
	start: number,
	end: number
): Generator<{ type: string; at: number; body: number; end: number }> {
	let i = start;
	while (i + 8 <= end) {
		let size = u32be(b, i);
		const type = ascii(b, i + 4, 4);
		let body = i + 8;
		if (size === 1) {
			if (i + 16 > end) return;
			size = u32be(b, i + 8) * 2 ** 32 + u32be(b, i + 12);
			body = i + 16;
		} else if (size === 0) size = end - i;
		if (size < 8 || i + size > end) return;
		yield { type, at: i, body, end: i + size };
		i += size;
	}
}

function avifSize(b: Uint8Array): Size | null {
	const meta = [...boxes(b, 0, b.length)].find((x) => x.type === 'meta');
	if (!meta) return null;
	const iprp = [...boxes(b, meta.body + 4, meta.end)].find((x) => x.type === 'iprp');
	if (!iprp) return null;
	const ipco = [...boxes(b, iprp.body, iprp.end)].find((x) => x.type === 'ipco');
	if (!ipco) return null;
	let best: Size | null = null;
	for (const p of boxes(b, ipco.body, ipco.end)) {
		if (p.type !== 'ispe') continue;
		const s = { width: u32be(b, p.body + 4), height: u32be(b, p.body + 8) };
		if (!best || s.width * s.height > best.width * best.height) best = s;
	}
	return best;
}

/** True when an AVIF carries an Exif or XMP item. We refuse those rather than rewrite the container. */
export function avifHasMetadata(b: Uint8Array): boolean {
	const meta = [...boxes(b, 0, b.length)].find((x) => x.type === 'meta');
	if (!meta) return false;
	const iinf = [...boxes(b, meta.body + 4, meta.end)].find((x) => x.type === 'iinf');
	if (!iinf) return false;
	const version = b[iinf.body];
	for (const e of boxes(b, iinf.body + 4 + (version === 0 ? 2 : 4), iinf.end)) {
		if (e.type !== 'infe') continue;
		const v = b[e.body];
		if (v < 2) continue;
		const typeAt = e.body + 4 + (v === 2 ? 2 : 4) + 2;
		const itemType = ascii(b, typeAt, 4);
		if (itemType === 'Exif' || itemType === 'mime') return true;
	}
	return false;
}

/** A minimal EXIF APP1 segment that carries only the Orientation tag, so rotated phone photos still display upright. */
function orientationApp1(orientation: number): Uint8Array {
	const tiff = [
		0x4d,
		0x4d,
		0,
		42,
		0,
		0,
		0,
		8,
		0,
		1,
		0x01,
		0x12,
		0,
		3,
		0,
		0,
		0,
		1,
		0,
		orientation,
		0,
		0,
		0,
		0,
		0,
		0
	];
	const body = [...[0x45, 0x78, 0x69, 0x66, 0, 0], ...tiff];
	const len = body.length + 2;
	return Uint8Array.from([0xff, 0xe1, len >> 8, len & 0xff, ...body]);
}

function concat(parts: Uint8Array[]): Uint8Array {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
}

export type Stripped = { bytes: Uint8Array; changed: boolean } | Fail;

/**
 * Remove location and other metadata without re-encoding. JPEG: EXIF/XMP (APP1), IPTC (APP13)
 * and comments go; orientation is kept in a minimal EXIF; ICC colour (APP2) stays. PNG: eXIf
 * and text chunks go. WebP: EXIF and XMP chunks go. GIF has no EXIF. AVIF with metadata is
 * refused.
 */
export function stripMetadata(b: Uint8Array, type: string): Stripped {
	if (type === 'image/jpeg') return stripJpeg(b);
	if (type === 'image/png') return stripPng(b);
	if (type === 'image/webp') return stripWebp(b);
	if (type === 'image/avif')
		return avifHasMetadata(b)
			? bad(
					'This AVIF carries photo metadata (it may include location). Export it without metadata, or use JPEG, PNG or WebP.'
				)
			: { bytes: b, changed: false };
	return { bytes: b, changed: false };
}

function stripJpeg(b: Uint8Array): Stripped {
	const keep: Uint8Array[] = [b.subarray(0, 2)];
	let changed = false;
	let orientation = 1;
	let i = 2;
	let insertAt = 1;
	while (i + 4 <= b.length) {
		if (b[i] !== 0xff) return bad('This JPEG is damaged');
		const marker = b[i + 1];
		if (marker === 0xda) {
			keep.push(b.subarray(i));
			break;
		}
		if (marker === 0xff) {
			i++;
			continue;
		}
		const len = u16be(b, i + 2);
		const seg = b.subarray(i, i + 2 + len);
		const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
		if (marker === 0xe1 && ascii(b, i + 4, 4) === 'Exif')
			orientation = exifOrientation(b.subarray(i + 10, i + 2 + len)) ?? orientation;
		if (drop) changed = true;
		else {
			keep.push(seg);
			if (marker === 0xe0) insertAt = keep.length;
		}
		i += 2 + len;
	}
	if (!changed) return { bytes: b, changed: false };
	if (orientation !== 1) keep.splice(insertAt, 0, orientationApp1(orientation));
	return { bytes: concat(keep), changed: true };
}

const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
function stripPng(b: Uint8Array): Stripped {
	const keep: Uint8Array[] = [b.subarray(0, 8)];
	let changed = false;
	let i = 8;
	while (i + 12 <= b.length) {
		const len = u32be(b, i);
		const type = ascii(b, i + 4, 4);
		const end = i + 12 + len;
		if (end > b.length) return bad('This PNG is damaged');
		if (PNG_DROP.has(type)) changed = true;
		else keep.push(b.subarray(i, end));
		i = end;
		if (type === 'IEND') break;
	}
	return changed ? { bytes: concat(keep), changed } : { bytes: b, changed: false };
}

function stripWebp(b: Uint8Array): Stripped {
	const keep: Uint8Array[] = [];
	let changed = false;
	let i = 12;
	while (i + 8 <= b.length) {
		const type = ascii(b, i, 4);
		const len = b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24);
		const end = i + 8 + len + (len & 1);
		if (end > b.length + 1) return bad('This WebP is damaged');
		if (type === 'EXIF' || type === 'XMP ') changed = true;
		else keep.push(b.subarray(i, Math.min(end, b.length)));
		i = end;
	}
	if (!changed) return { bytes: b, changed: false };
	const vp8x = keep.find((c) => ascii(c, 0, 4) === 'VP8X');
	if (vp8x) {
		const copy = Uint8Array.from(vp8x);
		copy[8] &= ~0x0c; // clear the EXIF (0x08) and XMP (0x04) flags
		keep[keep.indexOf(vp8x)] = copy;
	}
	const body = concat(keep);
	const head = new Uint8Array(12);
	head.set(b.subarray(0, 12));
	const riff = body.length + 4;
	head[4] = riff & 0xff;
	head[5] = (riff >> 8) & 0xff;
	head[6] = (riff >> 16) & 0xff;
	head[7] = (riff >>> 24) & 0xff;
	return { bytes: concat([head, body]), changed: true };
}

/** Reads `length` bytes at `offset` (a ranged GET, or a file read). */
export type ReadAt = (offset: number, length: number) => Promise<Uint8Array>;

export type VideoInfo = { width: number | null; height: number | null; codecs: string[] };

/**
 * Walk an MP4's top-level boxes with small ranged reads, then read `moov` (at most 8 MB) and
 * list the video sample entry types and size. `avc1`/`avc3` is H.264.
 */
export async function mp4Info(read: ReadAt, total: number): Promise<VideoInfo | Fail> {
	let at = 0;
	let moov: { at: number; size: number } | null = null;
	for (let n = 0; n < 64 && at + 8 <= total; n++) {
		const h = await read(at, 16);
		let size = u32be(h, 0);
		const type = ascii(h, 4, 4);
		if (size === 1) size = u32be(h, 8) * 2 ** 32 + u32be(h, 12);
		else if (size === 0) size = total - at;
		if (size < 8) return bad('This MP4 is damaged');
		if (type === 'moov') {
			moov = { at, size };
			break;
		}
		at += size;
	}
	if (!moov) return bad('This MP4 has no index (moov box)');
	if (moov.size > 8 * MB) return bad('This MP4 index is too large');
	const m = await read(moov.at, moov.size);
	const out: VideoInfo = { width: null, height: null, codecs: [] };
	const walk = (start: number, end: number, depth: number) => {
		if (depth > 8) return;
		for (const x of boxes(m, start, end)) {
			if (['trak', 'mdia', 'minf', 'stbl'].includes(x.type)) walk(x.body, x.end, depth + 1);
			else if (x.type === 'stsd') {
				for (const e of boxes(m, x.body + 8, x.end)) {
					out.codecs.push(e.type);
					if (
						(e.type === 'avc1' || e.type === 'avc3' || e.type === 'hvc1' || e.type === 'hev1') &&
						out.width === null
					) {
						out.width = u16be(m, e.body + 24);
						out.height = u16be(m, e.body + 26);
					}
				}
			}
		}
	};
	walk(8, m.length, 0);
	return out;
}

export const isH264 = (v: VideoInfo) => v.codecs.some((c) => c === 'avc1' || c === 'avc3');

/** The media list an update or draft carries, before each URL is checked against our storage. */
export type MediaInput = { url: string; alt: string | null; poster: string | null };

export function parseMediaList(raw: unknown, max = 4): MediaInput[] | Fail {
	if (raw === null || raw === undefined) return [];
	if (!Array.isArray(raw)) return bad('media must be a list of { url, alt?, poster? }');
	if (raw.length > max) return bad(`An update can have at most ${max} pictures or videos`);
	const out: MediaInput[] = [];
	for (const item of raw) {
		const o = typeof item === 'string' ? { url: item } : item;
		if (!o || typeof o !== 'object') return bad('media must be a list of { url, alt?, poster? }');
		const { url, alt, poster } = o as Record<string, unknown>;
		if (typeof url !== 'string' || !url.trim()) return bad('Each media item needs a url');
		if (alt !== undefined && alt !== null && typeof alt !== 'string')
			return bad('alt must be text');
		if (typeof alt === 'string' && alt.length > 400)
			return bad('Keep alt text under 400 characters');
		if (poster !== undefined && poster !== null && typeof poster !== 'string')
			return bad('poster must be a url');
		out.push({
			url: url.trim(),
			alt: typeof alt === 'string' && alt.trim() ? alt.trim() : null,
			poster: typeof poster === 'string' && poster.trim() ? poster.trim() : null
		});
	}
	if (new Set(out.map((m) => m.url)).size !== out.length)
		return bad('The same picture is attached twice');
	return out;
}

export type MediaUrl = { key: string; url: string; own: boolean };

const KEY = /^media\/[A-Za-z0-9_-]{16,64}\.(png|jpg|webp|gif|avif|mp4)$/;
const trimBase = (b: string) => b.trim().replace(/\/+$/, '');

/**
 * Where a media URL lives, or null when it is not on our storage.
 *
 * With R2, `writeBase` (R2_PUBLIC_BASE) is this environment's own bucket: `own` is true and the
 * file is checked like any upload. `readBases` (R2_READ_BASES) are other environments' buckets
 * that may be shown and re-attached but are never written: nonprod lists the prod base, because
 * its rows were copied from prod; prod lists none, so it never accepts a nonprod URL.
 *
 * On a hub (no base) files live at /uploads/media/<name>, given as a path or a full URL.
 */
export function matchMediaUrl(
	url: string,
	writeBase: string | null,
	readBases: string[] = []
): MediaUrl | null {
	const under = (base: string) => {
		const b = trimBase(base) + '/';
		if (!url.startsWith(b)) return null;
		const key = url.slice(b.length);
		return KEY.test(key) ? { key, url: b + key } : null;
	};
	if (writeBase) {
		const own = under(writeBase);
		if (own) return { ...own, own: true };
		for (const base of readBases) {
			const other = base.trim() ? under(base) : null;
			if (other) return { ...other, own: false };
		}
		return null;
	}
	let path = url;
	if (/^https?:\/\//i.test(url)) {
		try {
			path = new URL(url).pathname;
		} catch {
			return null;
		}
	}
	if (!path.startsWith('/uploads/')) return null;
	const key = path.slice('/uploads/'.length);
	return KEY.test(key) ? { key, url: `/uploads/${key}`, own: true } : null;
}

/** Just the key, for this environment's own storage. */
export function keyFromUrl(url: string, publicBase: string | null): string | null {
	const m = matchMediaUrl(url, publicBase);
	return m?.own ? m.key : null;
}

export function parseBases(raw: string | undefined | null): string[] {
	return (raw ?? '')
		.split(',')
		.map(trimBase)
		.filter((b) => /^https:\/\/[^/\s]+/.test(b));
}

export const kindFromKey = (key: string): MediaKind => (key.endsWith('.mp4') ? 'video' : 'image');
