import { expect, test } from '@playwright/test';
import postgres from 'postgres';

/**
 * Bug: deleteAccount ran about 14 statements with no transaction. A failure partway left a
 * half-deleted account: sessions, sign-ins and follows gone, but the profile still there.
 * A trigger scoped to this one test user makes the late `user` update fail, and nothing may change.
 * The same test runs on postgres-js (transaction) and neon-http (batch) via npm run test:e2e:neon.
 */
test('a failure partway through account deletion changes nothing', async ({ page, browser }) => {
	test.skip(process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
	const url = process.env.DATABASE_URL || '';
	expect(url.endsWith('/postup_test')).toBeTruthy();
	const sql = postgres(url, { max: 1, onnotice() {} });
	const t = Date.now();
	const pid = `atomic-${t}`;

	await page.goto(`/auth/mock?id=${pid}&name=Atom%20Ic`);
	const origin = new URL(page.url()).origin;
	expect((await page.request.post('/api/agent/tokens', { data: { scope: 'projects' } })).status()).toBe(200);
	const created = await page.request.post('/api/postups', {
		data: { activity: `atomic-${t}`, placeName: 'Bean Theory', latitude: 33.976, longitude: -118.417, until: '2h' }
	});
	expect(created.ok()).toBeTruthy();
	const [{ user_id: userId }] = await sql<{ user_id: string }[]>`
		select user_id from oauth_account where provider = 'mock' and provider_user_id = ${pid}`;

	// Someone follows them, so a follow row exists to be deleted.
	const fan = await browser.newContext();
	const f = await fan.newPage();
	await f.goto(`${origin}/auth/mock?id=fan-${pid}&name=Fan`);
	const me = (await (await page.request.get('/api/me')).json()) as { username: string };
	await f.goto(`${origin}/u/${me.username}`);
	await f.getByTestId('follow').click();
	await expect(f.getByTestId('follow')).toHaveText('Following');
	await fan.close();

	const snapshot = async () => {
		const [row] = await sql`
			select
				(select count(*)::int from session where user_id = ${userId}) as sessions,
				(select count(*)::int from oauth_account where user_id = ${userId}) as sign_ins,
				(select count(*)::int from follow where target_type = 'user' and target_id = ${userId}) as followers,
				(select count(*)::int from agent_token where user_id = ${userId} and revoked_at is null) as live_tokens,
				(select count(*)::int from post where user_id = ${userId} and status = 'live') as live_posts,
				(select username from "user" where id = ${userId}) as username,
				(select deleted_at from "user" where id = ${userId}) as deleted_at`;
		return row;
	};
	const before = await snapshot();
	expect(before).toMatchObject({ sessions: 1, sign_ins: 1, followers: 1, live_tokens: 1, live_posts: 1, deleted_at: null });

	const fn = `atomic_fail_${t}`;
	await sql.unsafe(`
		CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'injected failure partway through deleteAccount'; END $$`);
	await sql.unsafe(`
		CREATE TRIGGER ${fn} BEFORE UPDATE ON "user" FOR EACH ROW
		WHEN (OLD.id = '${userId}' AND NEW.deleted_at IS NOT NULL) EXECUTE FUNCTION ${fn}()`);
	try {
		const res = await page.request.delete('/api/me');
		expect(res.ok()).toBeFalsy();
		expect(await snapshot()).toEqual(before);
	} finally {
		await sql.unsafe(`DROP TRIGGER IF EXISTS ${fn} ON "user"`);
		await sql.unsafe(`DROP FUNCTION IF EXISTS ${fn}()`);
	}

	// Without the injected failure, the same request deletes the account.
	expect((await page.request.delete('/api/me')).ok()).toBeTruthy();
	const after = await snapshot();
	expect(after).toMatchObject({ sessions: 0, sign_ins: 0, followers: 0, live_tokens: 0, live_posts: 0 });
	expect(after.deleted_at).not.toBeNull();
	await sql.end();
});
