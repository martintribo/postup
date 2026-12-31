import { describe, expect, it } from 'vitest';
import { asCover, asMediaList, coverChoices, coverOf, mediaStill, parseCover } from './project-cover';

const img = (n: string) => `/uploads/media/${n.padEnd(20, 'a')}.jpg`;

describe('project covers', () => {
	it('prefers the set cover, then an old markdown image, then the newest update picture', () => {
		const updates = [{ media: [{ url: img('new'), kind: 'image' as const }] }, { media: [{ url: img('old'), kind: 'image' as const }] }];
		expect(coverOf({ coverMedia: { url: img('set'), alt: 'Set' } }, updates)?.url).toBe(img('set'));
		expect(coverOf({ description: 'Hi ![c](/uploads/projects/x.png)' }, updates)?.url).toBe('/uploads/projects/x.png');
		expect(coverOf({ description: 'plain' }, updates)?.url).toBe(img('new'));
		expect(coverOf({ description: '![x](placeholder)' }, [])).toBeNull();
	});

	it('skips updates without pictures and uses a video poster', () => {
		const updates = [
			{ media: [], body: 'just text' },
			{ media: [{ url: '/uploads/media/v.mp4', kind: 'video' as const, poster: img('poster') }] }
		];
		expect(coverOf({}, updates)?.url).toBe(img('poster'));
		expect(mediaStill([{ url: '/v.mp4', kind: 'video' }])).toBeNull();
		expect(coverOf({}, [{ body: 'old ![p](/uploads/updates/a.png)' }])?.url).toBe('/uploads/updates/a.png');
	});

	it('reads covers and media lists from objects or JSON text (both drivers)', () => {
		expect(asCover('{"url":"/a.png","alt":"A"}')).toEqual({ url: '/a.png', alt: 'A' });
		expect(asCover({ url: '/a.png' })).toEqual({ url: '/a.png' });
		expect(asCover('nope')).toBeNull();
		expect(asCover(null)).toBeNull();
		expect(asMediaList('[{"url":"/a.png","kind":"image"}]')).toHaveLength(1);
		expect(asMediaList({})).toBeNull();
	});

	it('parses a raw cover: null clears, url required, alt trimmed and capped', () => {
		expect(parseCover(null)).toBeNull();
		expect(parseCover({ url: ' /a.png ', alt: '  A  ' })).toEqual({ url: '/a.png', alt: 'A' });
		expect(parseCover('/a.png')).toEqual({ url: '/a.png', alt: null });
		expect(parseCover({ alt: 'x' })).toEqual({ error: 'cover.url is required' });
		expect(parseCover([1])).toMatchObject({ error: expect.any(String) });
		expect((parseCover({ url: '/a', alt: 'x'.repeat(300) }) as { alt: string }).alt).toHaveLength(200);
	});

	it('offers update pictures on our storage as cover choices, newest first, no repeats', () => {
		const a = img('one');
		const out = coverChoices([
			[{ url: a, kind: 'image', alt: 'One' }, { url: '/uploads/media/clip0000000000000000.mp4', kind: 'video', poster: img('two') }],
			[{ url: a, kind: 'image' }, { url: '/uploads/projects/legacy.png', kind: 'image' }]
		]);
		expect(out.map((c) => c.url)).toEqual([a, img('two')]);
		expect(out[0].alt).toBe('One');
	});
});
