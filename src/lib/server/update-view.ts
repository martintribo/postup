import type { ProjectCover, UpdateCardView, UpdateMedia } from '$lib/contracts';
import { asCover } from '$lib/project-cover';
import { dayLabel } from './projects-view';

/**
 * One project_status row as a tweet card (UpdateCard.svelte). New rows carry `media` and
 * `article`; older rows kept their pictures as markdown in `body`, so those images become the
 * card's media and are taken out of the text.
 */
export type UpdateRowLike = {
	id: number;
	projectId: number;
	projectName: string;
	projectDescription?: string | null;
	/** The project's set cover: the card's small project picture. */
	projectCover?: ProjectCover | string | null;
	pitch: string | null;
	title: string | null;
	body: string;
	media?: UpdateMedia[] | null;
	article?: string | null;
	at: Date | string;
};

const IMG = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

export function legacyImages(body: string): UpdateMedia[] {
	const out: UpdateMedia[] = [];
	for (const m of body.matchAll(IMG)) {
		if (m[2] === 'placeholder' || out.some((x) => x.url === m[2])) continue;
		out.push({ url: m[2], kind: 'image', alt: m[1] || null });
		if (out.length === 4) break;
	}
	return out;
}

const firstImg = (md: string | null | undefined) => {
	const m = /!\[[^\]]*\]\(([^)\s]+)\)/.exec(md ?? '');
	return m && m[1] !== 'placeholder' ? m[1] : null;
};

const coverUrl = (c: ProjectCover | string | null | undefined) => asCover(c)?.url ?? null;

export function updateCard(r: UpdateRowLike, now = new Date()): UpdateCardView {
	const iso = new Date(r.at).toISOString();
	const media =
		Array.isArray(r.media) && r.media.length ? r.media.slice(0, 4) : legacyImages(r.body ?? '');
	return {
		id: r.id,
		projectId: r.projectId,
		projectName: r.projectName,
		projectIcon: coverUrl(r.projectCover) ?? firstImg(r.projectDescription),
		pitch: r.pitch,
		title: r.title,
		text: (r.body ?? '')
			.replace(IMG, '')
			.replace(/\n{3,}/g, '\n\n')
			.trim(),
		media,
		article: r.article?.trim() ? r.article.trim() : null,
		at: iso,
		when: dayLabel(iso, now)
	};
}
