import { describe, expect, it } from 'vitest';
import {
	avifHasMetadata,
	checkUploadRequest,
	imageSize,
	isH264,
	keyFromUrl,
	matchMediaUrl,
	mp4Info,
	parseBases,
	parseMediaList,
	sniff,
	stripMetadata
} from './media-rules';

const enc = (s: string) => [...s].map((c) => c.charCodeAt(0));
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n: number) => [(n >> 8) & 255, n & 255];
const box = (type: string, body: number[]) => [...u32(8 + body.length), ...enc(type), ...body];
const has = (b: Uint8Array, s: string) => Buffer.from(b).includes(Buffer.from(s, 'latin1'));

/** A JPEG with EXIF (orientation 6 plus a GPS marker string), a comment, and a 20x10 frame. */
function jpeg(orientation = 6) {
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
		0,
		...enc('GPS 34.0522N 118.2437W')
	];
	const app1 = [0xff, 0xe1, ...u16(2 + 6 + tiff.length), ...enc('Exif'), 0, 0, ...tiff];
	const app0 = [0xff, 0xe0, ...u16(16), ...enc('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
	const icc = [0xff, 0xe2, ...u16(2 + 12), ...enc('ICC_PROFILE'), 0];
	const com = [0xff, 0xfe, ...u16(2 + 9), ...enc('my secret')];
	const sof = [
		0xff,
		0xc0,
		...u16(17),
		8,
		...u16(10),
		...u16(20),
		3,
		1,
		0x22,
		0,
		2,
		0x11,
		1,
		3,
		0x11,
		1
	];
	const sos = [0xff, 0xda, ...u16(12), 3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0, 1, 2, 3, 0xff, 0xd9];
	return Uint8Array.from([0xff, 0xd8, ...app0, ...app1, ...icc, ...com, ...sof, ...sos]);
}

function png(extra: [string, number[]][] = []) {
	const chunk = (type: string, body: number[]) => [
		...u32(body.length),
		...enc(type),
		...body,
		0,
		0,
		0,
		0
	];
	return Uint8Array.from([
		0x89,
		...enc('PNG'),
		0x0d,
		0x0a,
		0x1a,
		0x0a,
		...chunk('IHDR', [...u32(640), ...u32(480), 8, 6, 0, 0, 0]),
		...extra.flatMap(([t, b]) => chunk(t, b)),
		...chunk('IDAT', [1, 2, 3]),
		...chunk('IEND', [])
	]);
}

function webp() {
	const chunk = (type: string, body: number[]) => [
		...enc(type),
		body.length & 255,
		(body.length >> 8) & 255,
		0,
		0,
		...body,
		...(body.length & 1 ? [0] : [])
	];
	const vp8x = chunk('VP8X', [0x08 | 0x04 | 0x10, 0, 0, 0, 99, 0, 0, 49, 0, 0]);
	const body = [
		...enc('WEBP'),
		...vp8x,
		...chunk('VP8 ', [1, 2, 3, 4]),
		...chunk('EXIF', enc('GPS here')),
		...chunk('XMP ', enc('<x/>'))
	];
	return Uint8Array.from([
		...enc('RIFF'),
		body.length & 255,
		(body.length >> 8) & 255,
		0,
		0,
		...body
	]);
}

function mp4(codec = 'avc1', moovFirst = false) {
	const ftyp = box('ftyp', [...enc('isom'), 0, 0, 2, 0, ...enc('isomiso2avc1mp41')]);
	const entry = box(codec, [
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		1,
		...new Array(16).fill(0),
		...u16(1280),
		...u16(720),
		...new Array(50).fill(0)
	]);
	const stsd = box('stsd', [0, 0, 0, 0, ...u32(1), ...entry]);
	const moov = box('moov', box('trak', box('mdia', box('minf', box('stbl', stsd)))));
	const mdat = box('mdat', new Array(64).fill(7));
	return Uint8Array.from(moovFirst ? [...ftyp, ...moov, ...mdat] : [...ftyp, ...mdat, ...moov]);
}

const reader = (b: Uint8Array) => async (o: number, n: number) => b.subarray(o, o + n);

describe('checkUploadRequest', () => {
	it('takes the allowed types within their limits', () => {
		expect(checkUploadRequest({ contentType: 'image/png', size: 100 })).toMatchObject({
			type: 'image/png'
		});
		expect(checkUploadRequest({ contentType: 'image/jpg', size: 100 })).toMatchObject({
			type: 'image/jpeg'
		});
		expect(checkUploadRequest({ filename: 'clip.MP4', size: 10 * 1024 * 1024 })).toMatchObject({
			type: 'video/mp4',
			rule: { kind: 'video' }
		});
	});
	it('refuses other types, missing sizes and files over the limit', () => {
		expect(checkUploadRequest({ contentType: 'image/svg+xml', size: 10 })).toMatchObject({
			status: 400
		});
		expect(checkUploadRequest({ contentType: 'video/quicktime', size: 10 })).toMatchObject({
			status: 400
		});
		expect(checkUploadRequest({ contentType: 'image/png' })).toMatchObject({ status: 400 });
		expect(
			checkUploadRequest({ contentType: 'image/png', size: 8 * 1024 * 1024 + 1 })
		).toMatchObject({ status: 413 });
		expect(
			checkUploadRequest({ contentType: 'video/mp4', size: 25 * 1024 * 1024 + 1 })
		).toMatchObject({ status: 413 });
	});
});

describe('sniff', () => {
	it('reads the real type from magic bytes', () => {
		expect(sniff(jpeg())).toBe('image/jpeg');
		expect(sniff(png())).toBe('image/png');
		expect(sniff(webp())).toBe('image/webp');
		expect(sniff(Uint8Array.from(enc('GIF89a\x01\x00\x01\x00')))).toBe('image/gif');
		expect(sniff(mp4())).toBe('video/mp4');
		expect(sniff(Uint8Array.from(box('ftyp', [...enc('avif'), 0, 0, 0, 0, ...enc('mif1')])))).toBe(
			'image/avif'
		);
	});
	it('says null for anything else, such as HTML or SVG renamed to .png', () => {
		expect(sniff(Uint8Array.from(enc('<svg xmlns="http://www.w3.org/2000/svg">')))).toBeNull();
		expect(sniff(Uint8Array.from(enc('<!doctype html><script>')))).toBeNull();
		expect(sniff(Uint8Array.from(box('ftyp', [...enc('qt  '), 0, 0, 0, 0])))).toBeNull();
	});
});

describe('imageSize', () => {
	it('reads PNG, WebP and JPEG (rotated by EXIF orientation)', () => {
		expect(imageSize(png(), 'image/png')).toEqual({ width: 640, height: 480 });
		expect(imageSize(webp(), 'image/webp')).toEqual({ width: 100, height: 50 });
		expect(imageSize(jpeg(1), 'image/jpeg')).toEqual({ width: 20, height: 10 });
		expect(imageSize(jpeg(6), 'image/jpeg')).toEqual({ width: 10, height: 20 });
	});
});

describe('stripMetadata', () => {
	it('JPEG: drops EXIF/GPS and comments, keeps ICC and the orientation', () => {
		const out = stripMetadata(jpeg(6), 'image/jpeg');
		if ('error' in out) throw new Error(out.error);
		expect(out.changed).toBe(true);
		expect(has(out.bytes, 'GPS')).toBe(false);
		expect(has(out.bytes, 'my secret')).toBe(false);
		expect(has(out.bytes, 'ICC_PROFILE')).toBe(true);
		expect(imageSize(out.bytes, 'image/jpeg')).toEqual({ width: 10, height: 20 });
		expect(sniff(out.bytes)).toBe('image/jpeg');
	});
	it('JPEG with orientation 1: no EXIF left at all', () => {
		const out = stripMetadata(jpeg(1), 'image/jpeg');
		if ('error' in out) throw new Error(out.error);
		expect(has(out.bytes, 'Exif')).toBe(false);
	});
	it('PNG: drops eXIf and text chunks', () => {
		const out = stripMetadata(
			png([
				['eXIf', enc('GPS')],
				['tEXt', enc('Comment\0where I live')]
			]),
			'image/png'
		);
		if ('error' in out) throw new Error(out.error);
		expect(out.changed).toBe(true);
		expect(has(out.bytes, 'GPS')).toBe(false);
		expect(has(out.bytes, 'where I live')).toBe(false);
		expect(has(out.bytes, 'IDAT')).toBe(true);
		expect(stripMetadata(png(), 'image/png')).toMatchObject({ changed: false });
	});
	it('WebP: drops EXIF and XMP chunks, clears their flags, fixes the RIFF size', () => {
		const out = stripMetadata(webp(), 'image/webp');
		if ('error' in out) throw new Error(out.error);
		expect(has(out.bytes, 'GPS here')).toBe(false);
		expect(has(out.bytes, 'XMP ')).toBe(false);
		expect(out.bytes[20] & 0x0c).toBe(0);
		const riff = out.bytes[4] | (out.bytes[5] << 8) | (out.bytes[6] << 16);
		expect(riff).toBe(out.bytes.length - 8);
		expect(imageSize(out.bytes, 'image/webp')).toEqual({ width: 100, height: 50 });
	});
	it('AVIF: refused when it carries an Exif item', () => {
		const infe = box('infe', [2, 0, 0, 0, ...u16(1), ...u16(0), ...enc('Exif'), 0]);
		const iinf = box('iinf', [0, 0, 0, 0, ...u16(1), ...infe]);
		const meta = box('meta', [0, 0, 0, 0, ...iinf]);
		const file = Uint8Array.from([...box('ftyp', [...enc('avif'), 0, 0, 0, 0]), ...meta]);
		expect(avifHasMetadata(file)).toBe(true);
		expect(stripMetadata(file, 'image/avif')).toMatchObject({ status: 400 });
	});
});

describe('mp4Info', () => {
	it('finds H.264 and the size whether moov is at the end or the start', async () => {
		for (const first of [false, true]) {
			const file = mp4('avc1', first);
			const info = await mp4Info(reader(file), file.length);
			if ('error' in info) throw new Error(info.error);
			expect(isH264(info)).toBe(true);
			expect(info).toMatchObject({ width: 1280, height: 720 });
		}
	});
	it('sees HEVC as not H.264, and refuses a file with no index', async () => {
		const hevc = mp4('hvc1');
		const info = await mp4Info(reader(hevc), hevc.length);
		if ('error' in info) throw new Error(info.error);
		expect(isH264(info)).toBe(false);
		const noMoov = Uint8Array.from([...box('ftyp', enc('isom0000')), ...box('mdat', [1, 2, 3])]);
		expect(await mp4Info(reader(noMoov), noMoov.length)).toMatchObject({ status: 400 });
	});
});

describe('parseMediaList', () => {
	it('takes up to 4 items as objects or plain URLs', () => {
		expect(parseMediaList(undefined)).toEqual([]);
		expect(
			parseMediaList([
				'/uploads/media/a.png',
				{ url: '/uploads/media/b.mp4', alt: ' demo ', poster: '/uploads/media/c.jpg' }
			])
		).toEqual([
			{ url: '/uploads/media/a.png', alt: null, poster: null },
			{ url: '/uploads/media/b.mp4', alt: 'demo', poster: '/uploads/media/c.jpg' }
		]);
	});
	it('refuses more than 4, duplicates and bad shapes', () => {
		expect(parseMediaList(['a', 'b', 'c', 'd', 'e'])).toMatchObject({ status: 400 });
		expect(parseMediaList(['a', 'a'])).toMatchObject({ status: 400 });
		expect(parseMediaList('a')).toMatchObject({ status: 400 });
		expect(parseMediaList([{ alt: 'x' }])).toMatchObject({ status: 400 });
	});
});

describe('keyFromUrl', () => {
	const key = 'media/AbCdEfGhIjKlMnOpQrStUvWx.jpg';
	it('with R2, only URLs under the public base count', () => {
		const base = 'https://media.postup.now';
		expect(keyFromUrl(`${base}/${key}`, base)).toBe(key);
		expect(keyFromUrl(`${base}/${key}`, `${base}/`)).toBe(key);
		expect(keyFromUrl(`/uploads/${key}`, base)).toBeNull();
		expect(keyFromUrl(`https://evil.example/${key}`, base)).toBeNull();
		expect(keyFromUrl(`https://media.postup.now.evil.example/${key}`, base)).toBeNull();
		expect(keyFromUrl(`${base}/projects/x.png`, base)).toBeNull();
		expect(keyFromUrl(`${base}/media/../secret.jpg`, base)).toBeNull();
	});
	it('on a hub, the local uploads path (as a path or a full URL)', () => {
		expect(keyFromUrl(`/uploads/${key}`, null)).toBe(key);
		expect(keyFromUrl(`http://127.0.0.1:16018/uploads/${key}`, null)).toBe(key);
		expect(keyFromUrl(`https://example.com/x.jpg`, null)).toBeNull();
		expect(keyFromUrl(`/uploads/media/short.jpg`, null)).toBeNull();
	});
});

describe('matchMediaUrl: prod and nonprod buckets', () => {
	const key = 'media/AbCdEfGhIjKlMnOpQrStUvWx.mp4';
	const prod = 'https://media.postup.now';
	const nonprod = 'https://media-nonprod.postup.now';

	it('nonprod (writes nonprod, reads prod) accepts a prod URL as read-only', () => {
		const reads = parseBases(` ${prod}/ , not-a-url, http://insecure.example`);
		expect(reads).toEqual([prod]);
		expect(matchMediaUrl(`${nonprod}/${key}`, nonprod, reads)).toEqual({
			key,
			url: `${nonprod}/${key}`,
			own: true
		});
		expect(matchMediaUrl(`${prod}/${key}`, nonprod, reads)).toEqual({
			key,
			url: `${prod}/${key}`,
			own: false
		});
		expect(keyFromUrl(`${prod}/${key}`, nonprod)).toBeNull();
	});

	it('prod (no read bases) refuses a nonprod URL', () => {
		expect(matchMediaUrl(`${prod}/${key}`, prod, parseBases(''))).toMatchObject({ own: true });
		expect(matchMediaUrl(`${nonprod}/${key}`, prod, parseBases(undefined))).toBeNull();
	});

	it('a read base still only matches media keys', () => {
		expect(matchMediaUrl(`${prod}/projects/1-abc.png`, nonprod, [prod])).toBeNull();
	});
});
