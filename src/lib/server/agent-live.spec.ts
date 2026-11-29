import { describe, expect, it } from 'vitest';
import { descriptionWithCover, notesWithImage } from './agent-live';

describe('descriptionWithCover', () => {
	it('prepends a cover when the description has none', () => {
		expect(descriptionWithCover('A small space game.', '/uploads/projects/a.png')).toBe(
			'![cover](/uploads/projects/a.png)\n\nA small space game.'
		);
	});

	it('replaces the first image and leaves the rest', () => {
		const next = descriptionWithCover('![old](/uploads/projects/old.png)\n\nStill here.', '/uploads/projects/new.png');
		expect(next).toBe('![cover](/uploads/projects/new.png)\n\nStill here.');
	});
});

describe('notesWithImage', () => {
	it('joins notes and a markdown image', () => {
		expect(notesWithImage('First loop is in.', '/uploads/updates/shot.png')).toBe(
			'First loop is in.\n\n![](/uploads/updates/shot.png)'
		);
	});

	it('keeps notes alone when there is no image', () => {
		expect(notesWithImage('  Page 12 inked.  ', null)).toBe('Page 12 inked.');
	});
});
