import { describe, expect, it } from 'vitest';
import {
	DEFAULT_THRESHOLDS,
	cut,
	dailyPush,
	ntfyRequest,
	projectText,
	quietPush,
	reportPush,
	surgeDue,
	surgePush,
	thresholds,
	updateText
} from './alerts-rules';

const origin = 'https://postup.now';

describe('alert thresholds', () => {
	it('defaults to 5 signups an hour, 20 posts an hour, 10 writes by one account in 10 minutes', () => {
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

describe('alert text', () => {
	it('cuts to 120 characters, counting characters rather than UTF-16 units', () => {
		expect(cut('a'.repeat(120))).toBe('a'.repeat(120));
		const long = cut('☕'.repeat(200));
		expect([...long]).toHaveLength(120);
		expect(long.endsWith('…')).toBe(true);
		expect(cut('  two\n\nlines  ')).toBe('two lines');
	});

	it('a quiet push is low priority, has the username and what was posted, and links to the page', () => {
		const p = quietPush(
			'postup',
			{ username: 'sam', text: 'Writing the launch post', path: '/postups/7' },
			origin
		);
		expect(p).toEqual({
			title: 'New postup',
			body: '@sam: Writing the launch post',
			priority: 2,
			tags: ['coffee'],
			click: 'https://postup.now/postups/7'
		});
		expect(quietPush('signup', { username: 'sam', path: '/u/sam' }, origin).body).toBe(
			'@sam signed up'
		);
	});

	it('a quiet push body is at most 120 characters and drops image markdown', () => {
		const p = quietPush(
			'update',
			{ username: 'sam', text: `![](/uploads/a.png) ${'word '.repeat(60)}`, path: '/projects/1' },
			origin
		);
		expect([...p.body].length).toBeLessThanOrEqual(120);
		expect(p.body).not.toContain('uploads');
	});

	it('surges are urgent and say the count and the limit', () => {
		const t = thresholds({});
		expect(surgePush('signups', 6, t, origin)).toMatchObject({
			title: 'Signup surge',
			priority: 5,
			body: '6 signups in the last hour (alert above 5).'
		});
		expect(surgePush('posts', 25, t, origin).priority).toBe(5);
		const one = surgePush('user-writes', 12, t, origin, 'spammy');
		expect(one).toMatchObject({ priority: 5, click: 'https://postup.now/u/spammy' });
		expect(one.body).toContain('@spammy made 12');
	});

	it('a report is high priority and links to the admin queue', () => {
		const p = reportPush(
			{ reporter: 'vic', targetType: 'post', reason: 'not_public', details: 'home address' },
			origin
		);
		expect(p).toMatchObject({
			title: 'New report',
			priority: 4,
			click: 'https://postup.now/admin/reports'
		});
		expect(p.body).toBe('@vic reported a post as not public: home address');
	});

	it('the daily summary says "still quiet" when nothing happened', () => {
		expect(dailyPush({ signups: 0, postups: 0, projects: 0, updates: 0 }, origin).body).toMatch(
			/^Still quiet/
		);
		expect(dailyPush({ signups: 1, postups: 3, projects: 0, updates: 2 }, origin).body).toBe(
			'Last 24 hours: 1 signup, 3 postups, 0 projects, 2 updates.'
		);
	});

	it('project and update text', () => {
		expect(projectText({ name: 'Kiln', shortDescription: 'A pottery timer' })).toBe(
			'Kiln: A pottery timer'
		);
		expect(projectText({ name: 'Kiln', shortDescription: 'Kiln' })).toBe('Kiln');
		expect(updateText({ pitch: 'Shipped v2', title: null, body: 'notes' })).toBe('Shipped v2');
		expect(updateText({ pitch: null, title: null, body: 'only notes' })).toBe('only notes');
	});
});

describe('ntfy request', () => {
	it('posts the body to <url>/<topic> with UTF-8-safe query parameters and an optional bearer token', () => {
		const p = quietPush(
			'postup',
			{ username: 'zoë', text: 'Café day', path: '/postups/1' },
			origin
		);
		const { url, init } = ntfyRequest('http://127.0.0.1:9/', 'my-topic', p, 'tk_1');
		const u = new URL(url);
		expect(`${u.origin}${u.pathname}`).toBe('http://127.0.0.1:9/my-topic');
		expect(u.searchParams.get('title')).toBe('New postup');
		expect(u.searchParams.get('priority')).toBe('2');
		expect(u.searchParams.get('tags')).toBe('coffee');
		expect(u.searchParams.get('click')).toBe('https://postup.now/postups/1');
		expect(init.method).toBe('POST');
		expect(init.body).toBe('@zoë: Café day');
		expect((init.headers as Record<string, string>).authorization).toBe('Bearer tk_1');
		expect(
			(ntfyRequest('https://ntfy.sh', 't', p).init.headers as Record<string, string>).authorization
		).toBeUndefined();
	});
});
