import { expect, test } from '@playwright/test';
import postgres from 'postgres';

/**
 * Bug: deleting an account left its agent tokens working until they expired, so a connected
 * AI agent could keep reading and proposing project changes for a deleted user.
 * Every auth path must refuse a user whose deleted_at is set: sessions, agent tokens,
 * and SSO sign-in (web callback and native exchange share findOrCreateUser).
 */
test('a deleted account cannot be used by its agent token, its session, or an old sign-in link', async ({ page, browser }) => {
	test.skip(process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
	const url = process.env.DATABASE_URL || '';
	expect(url.endsWith('/postup_test')).toBeTruthy();
	const sql = postgres(url, { max: 1, onnotice() {} });
	const t = Date.now();
	const providerUserId = `del-${t}`;

	await page.goto(`/auth/mock?id=${providerUserId}&name=Del%20Etee`);
	const tok = await page.request.post('/api/agent/tokens', { data: { scope: 'projects' } });
	expect(tok.status()).toBe(200);
	const { token } = (await tok.json()) as { token: string };
	const asAgent = () => page.request.get('/api/agent/projects', { headers: { authorization: `Bearer ${token}` } });
	expect((await asAgent()).status()).toBe(200);
	const [{ user_id: userId }] = await sql<{ user_id: string }[]>`
		select user_id from oauth_account where provider = 'mock' and provider_user_id = ${providerUserId}`;
	const cookies = await page.context().cookies();

	expect((await page.request.delete('/api/me')).ok()).toBeTruthy();

	// deleteAccount revokes the user's agent tokens, and the token is refused.
	expect((await asAgent()).status()).toBe(401);
	const live = await sql`select id from agent_token where user_id = ${userId} and revoked_at is null`;
	expect(live).toHaveLength(0);

	// The old session cookie is refused too.
	const old = await browser.newContext();
	await old.addCookies(cookies);
	const session = (await (await old.request.get(new URL('/api/session', page.url()).toString())).json()) as { user: unknown };
	expect(session.user).toBeNull();
	await old.close();

	// Defense in depth: a token row that escaped revocation, for example one minted before this
	// fix, is still refused because the user is deleted.
	await sql`update agent_token set revoked_at = null where user_id = ${userId}`;
	expect((await asAgent()).status()).toBe(401);

	// An SSO link that still points at the deleted user starts a fresh account, never the tombstone.
	await sql`insert into oauth_account (provider, provider_user_id, user_id, email, created_at)
		values ('mock', ${providerUserId}, ${userId}, null, now())`;
	const again = await browser.newContext();
	const p2 = await again.newPage();
	await p2.goto(new URL(`/auth/mock?id=${providerUserId}&name=Del%20Again`, page.url()).toString());
	const me = (await (await p2.request.get('/api/session')).json()) as { user: { id: string } | null };
	expect(me.user).not.toBeNull();
	expect(me.user!.id).not.toBe(userId);
	const [link] = await sql<{ user_id: string }[]>`
		select user_id from oauth_account where provider = 'mock' and provider_user_id = ${providerUserId}`;
	expect(link.user_id).toBe(me.user!.id);
	const [tomb] = await sql<{ deleted_at: Date | null }[]>`select deleted_at from "user" where id = ${userId}`;
	expect(tomb.deleted_at).not.toBeNull();
	await again.close();
	await sql.end();
});
