/**
 * Which picture stands for a project. Pure, so pages, the server and tests share it.
 * Order: the cover the owner set, then an image in the old markdown description (how covers were
 * stored before `cover_media`), then the newest update that has a picture (a video's poster counts).
 */
import type { ProjectCover, UpdateMedia } from '$lib/contracts';

/** First markdown image URL in a text. */
export function firstImage(md: string | null | undefined): string | null {
	const m = /!\[([^\]]*)\]\(([^)\s]+)\)/.exec(md ?? '');
	return m && m[2] !== 'placeholder' ? m[2] : null;
}

/** The first still in an update's media: an image, or a video's poster. */
export function mediaStill(media: UpdateMedia[] | null | undefined): ProjectCover | null {
	for (const m of media ?? []) {
		if (m.kind === 'image') return { url: m.url, alt: m.alt ?? null, width: m.width ?? null, height: m.height ?? null };
		if (m.kind === 'video' && m.poster) return { url: m.poster, alt: m.alt ?? null };
	}
	return null;
}

type UpdateLike = { media?: UpdateMedia[] | null; body?: string | null };

/** `updates` newest first. */
export function coverOf(
	p: { coverMedia?: ProjectCover | null; description?: string | null },
	updates: UpdateLike[] = []
): ProjectCover | null {
	if (p.coverMedia?.url) return p.coverMedia;
	const legacy = firstImage(p.description);
	if (legacy) return { url: legacy, alt: null };
	for (const u of updates) {
		const still = mediaStill(u.media);
		if (still) return still;
		const old = firstImage(u.body);
		if (old) return { url: old, alt: null };
	}
	return null;
}

/** Check a raw `cover` from a form or an agent: null clears it, else {url, alt?}. */
export function parseCover(raw: unknown): { url: string; alt: string | null } | null | { error: string } {
	if (raw === null) return null;
	const v = typeof raw === 'string' ? { url: raw } : raw;
	if (!v || typeof v !== 'object' || Array.isArray(v)) return { error: 'cover must be {url, alt?} or null' };
	const { url, alt } = v as Record<string, unknown>;
	if (typeof url !== 'string' || !url.trim()) return { error: 'cover.url is required' };
	if (alt != null && typeof alt !== 'string') return { error: 'cover.alt must be text' };
	const a = typeof alt === 'string' ? alt.trim().slice(0, 200) : '';
	return { url: url.trim(), alt: a || null };
}

const parse = (v: string): unknown => {
	try {
		return JSON.parse(v);
	} catch {
		return null;
	}
};
/** jsonb read through raw SQL: postgres-js gives objects, neon-http can give text. */
export function asCover(v: unknown): ProjectCover | null {
	const o = typeof v === 'string' ? parse(v) : v;
	return o && typeof o === 'object' && typeof (o as ProjectCover).url === 'string' ? (o as ProjectCover) : null;
}
export function asMediaList(v: unknown): UpdateMedia[] | null {
	const o = typeof v === 'string' ? parse(v) : v;
	return Array.isArray(o) ? (o as UpdateMedia[]) : null;
}

const MEDIA_IMAGE = /\/media\/[A-Za-z0-9_-]{16,64}\.(png|jpg|webp|gif|avif)$/;
/** Pictures a cover can be picked from: update images and video posters on our storage, newest first, no repeats. */
export function coverChoices(lists: (UpdateMedia[] | null | undefined)[], max = 12): ProjectCover[] {
	const out: ProjectCover[] = [];
	for (const list of lists)
		for (const m of list ?? []) {
			const url = m.kind === 'image' ? m.url : m.poster;
			if (!url || !MEDIA_IMAGE.test(url.split('?')[0]) || out.some((c) => c.url === url)) continue;
			out.push({ url, alt: m.alt ?? null, width: m.kind === 'image' ? (m.width ?? null) : null, height: m.kind === 'image' ? (m.height ?? null) : null });
			if (out.length >= max) return out;
		}
	return out;
}
