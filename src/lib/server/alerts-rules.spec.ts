import { describe, expect, it } from 'vitest';
import {
	DEFAULT_THRESHOLDS,
	dailyPush,
	uploadsPausedPush,
	draftsPush,
	ntfyRequest,
	quietPush,
	reportPush,
	surgeDue,
	surgePush,
	thresholds,
	viewsSpikePush,
	type Push
} from './alerts-rules';

const origin = 'https://postup.now';

describe('alert thresholds', () => {
	it('defaults to 5 signups an hour, 20 posts an hour, 10 posts by one account in 10 minutes', () => {
		expect(thresholds({})).toEqual({ signupsPerHour: 5, postsPerHour: 20, userWrites10Min: 10 });
		expect(DEFAULT_THRESHOLDS).toEqual(thresholds({}));
	});

	it('reads each threshold from its env var', () => {
		expect(
			thresholds({
				ALERT_SIGNUPS_PER_HOUR: '12',
				ALERT_POSTS_PER_HOUR: '40',
				ALERT_USER_WRITES_10MIN: '3'
			})
		).toEqual({
			signupsPerHour: 12,
			postsPerHour: 40,
			userWrites10Min: 3
		});
	});

	it('keeps the default for an empty, zero, negative or non-integer value', () => {
		for (const bad of ['', '0', '-3', '2.5', 'lots']) {
			expect(thresholds({ ALERT_SIGNUPS_PER_HOUR: bad }).signupsPerHour).toBe(5);
		}
	});

	it('signups and posts alert when the count is above the limit', () => {
		const t = thresholds({});
		expect(surgeDue('signups', 5, t)).toBe(false);
		expect(surgeDue('signups', 6, t)).toBe(true);
		expect(surgeDue('posts', 20, t)).toBe(false);
		expect(surgeDue('posts', 21, t)).toBe(true);
	});

	it('one account alerts at the limit, not only above it', () => {
		const t = thresholds({});
		expect(surgeDue('user-writes', 9, t)).toBe(false);
		expect(surgeDue('user-writes', 10, t)).toBe(true);
	});
});

describe('alert text has kinds and counts only', () => {
	const t = thresholds({});
	const all: Push[] = [
		quietPush('signup', 4, origin),
		quietPush('postup', 1, origin),
		quietPush('project', 2, origin),
		quietPush('update', 3, origin),
		reportPush(2, origin),
		surgePush('signups', 7, t, origin),
		surgePush('posts', 23, t, origin),
		surgePush('user-writes', 12, t, origin),
		dailyPush({ signups: 1, postups: 3, projects: 0, updates: 2 }, origin),
		dailyPush({ signups: 0, postups: 0, projects: 0, updates: 0 }, origin),
		dailyPush({ signups: 0, postups: 1, projects: 0, updates: 0 }, origin, { uploads: 3, mbStored: 12, cleaned: 1 }),
		uploadsPausedPush(origin)
	];

	it('every push links to the admin activity page, never to a profile or post', () => {
		for (const p of all)
			expect(p.click).toMatch(
				/^https:\/\/postup\.now\/admin\/activity#(recent|counts|fast|reports)$/
			);
	});

	it('no push has an @name, a quote or a URL in its text', () => {
		for (const p of all) {
			expect(p.title + p.body).not.toMatch(/@|"|https?:/);
		}
	});

	it('the exact texts', () => {
		expect(all.map((p) => [p.title, p.body, p.priority])).toEqual([
			['New signup', '4 signups in the last 24 hours.', 2],
			['New postup', '1 postup in the last 24 hours.', 2],
			['New project', '2 projects in the last 24 hours.', 2],
			['Project update', '3 updates in the last 24 hours.', 2],
			['New report', '2 open reports to review.', 4],
			['Signup surge', 'Signup surge: 7 in the last hour (alert above 5).', 5],
			[
				'Posting surge',
				'Posting surge: 23 postups, projects and updates in the last hour (alert above 20).',
				5
			],
			['One account is writing fast', 'One account made 12 posts in 10 minutes (alert at 10).', 5],
			['PostUp daily summary', 'Last 24 hours: 1 signup, 3 postups, 0 projects, 2 updates.', 2],
			[
				'PostUp daily summary',
				'Still quiet: no signups, postups, projects or updates in the last 24 hours.',
				2
			],
			[
				'PostUp daily summary',
				'Last 24 hours: 0 signups, 1 postup, 0 projects, 0 updates.\nMedia: 3 uploads today, 12 MB stored, 1 unused file cleaned up.',
				2
			],
			[
				'Uploads paused for today',
				'The site-wide daily upload budget is used up. New uploads are refused until midnight UTC. Raise UPLOAD_DAILY_MAX or UPLOAD_DAILY_MB if this is expected.',
				5
			]
		]);
	});

	it('the one-account alert goes to the fast-writers section', () => {
		expect(surgePush('user-writes', 12, t, origin).click).toBe(
			'https://postup.now/admin/activity#fast'
		);
		expect(reportPush(1, origin).body).toBe('1 open report to review.');
	});
});

describe('drafts waiting', () => {
	it('is a quiet push with the count only, opening the review screen', () => {
		expect(draftsPush(3, origin)).toEqual({
			title: 'Drafts waiting',
			body: '3 drafts waiting for review.',
			priority: 2,
			tags: ['inbox_tray'],
			click: 'https://postup.now/drafts'
		});
		expect(draftsPush(1, origin).body).toBe('1 draft waiting for review.');
	});
});

describe('views spike', () => {
	it('is a priority-4 push with the count only, opening the views section', () => {
		expect(viewsSpikePush(812, 500, origin)).toEqual({
			title: 'Views spike',
			body: 'Views spike: 812 page views in the last hour (alert above 500).',
			priority: 4,
			tags: ['chart_with_upwards_trend'],
			click: 'https://postup.now/admin/activity#views'
		});
	});
});

describe('ntfy request', () => {
	it('posts the body to <url>/<topic> with query parameters and an optional bearer token', () => {
		const p = quietPush('postup', 3, origin);
		const { url, init } = ntfyRequest('http://127.0.0.1:9/', 'my-topic', p, 'tk_1');
		const u = new URL(url);
		expect(`${u.origin}${u.pathname}`).toBe('http://127.0.0.1:9/my-topic');
		expect(u.searchParams.get('title')).toBe('New postup');
		expect(u.searchParams.get('priority')).toBe('2');
		expect(u.searchParams.get('tags')).toBe('coffee');
		expect(u.searchParams.get('click')).toBe('https://postup.now/admin/activity#recent');
		expect(init.method).toBe('POST');
		expect(init.body).toBe('3 postups in the last 24 hours.');
		expect((init.headers as Record<string, string>).authorization).toBe('Bearer tk_1');
		expect(
			(ntfyRequest('https://ntfy.sh', 't', p).init.headers as Record<string, string>).authorization
		).toBeUndefined();
	});
});

describe('media in the daily summary', () => {
	it('adds uploads today, MB stored and files cleaned, counts only', () => {
		expect(dailyPush({ signups: 1, postups: 0, projects: 0, updates: 0 }, origin, { uploads: 1, mbStored: 40, cleaned: 2 }).body).toBe(
			'Last 24 hours: 1 signup, 0 postups, 0 projects, 0 updates.\nMedia: 1 upload today, 40 MB stored, 2 unused files cleaned up.'
		);
	});
});
