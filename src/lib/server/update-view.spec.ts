import { describe, expect, it, vi } from 'vitest';
vi.mock('./projects-view', () => ({ dayLabel: () => 'Today' }));
const { updateCard } = await import('./update-view');

const base = {
	id: 1,
	projectId: 2,
	projectName: 'Kiln',
	pitch: 'v0.4',
	title: null,
	at: '2026-12-28T18:00:00Z'
};

describe('updateCard', () => {
	it('an old row: markdown images become media and leave the text', () => {
		const c = updateCard({
			...base,
			body: 'Shipped presets.\n\n![](/uploads/updates/a.png)\n\n![shot](/uploads/updates/b.png)',
			projectDescription: '![c](/uploads/projects/c.png) About'
		});
		expect(c.text).toBe('Shipped presets.');
		expect(c.media).toEqual([
			{ url: '/uploads/updates/a.png', kind: 'image', alt: null },
			{ url: '/uploads/updates/b.png', kind: 'image', alt: 'shot' }
		]);
		expect(c.projectIcon).toBe('/uploads/projects/c.png');
		expect(c.article).toBeNull();
	});
	it('a new row keeps its media list and article', () => {
		const media = [
			{
				url: 'https://m.example/media/x.mp4',
				kind: 'video' as const,
				width: 640,
				height: 360,
				poster: null
			}
		];
		const c = updateCard({ ...base, body: 'Demo', media, article: '  Long story  ' });
		expect(c.media).toEqual(media);
		expect(c.article).toBe('Long story');
	});
});
