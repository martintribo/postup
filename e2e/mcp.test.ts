import { createHash, randomBytes } from 'node:crypto';
import {
	expect,
	request as pwRequest,
	test,
	type APIRequestContext,
	type Browser,
	type Page
} from '@playwright/test';
import postgres from 'postgres';
import { readHub } from '../scripts/verify/hub-env.mjs';

/** The MCP server at /mcp and its OAuth flow (docs/agent-drafts.md, "MCP"). */

const hub = readHub(process.cwd());
const origin = hub.testOrigin;
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
const REDIRECT = 'http://127.0.0.1:47123/callback';
test.describe.configure({ mode: 'serial' });
test.skip(() => process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
test.afterAll(async () => {
	await sql.end();
});

const b64url = (b: Buffer) =>
	b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function pkce() {
	const verifier = b64url(randomBytes(32));
	return { verifier, challenge: b64url(createHash('sha256').update(verifier).digest()) };
}

const t = Date.now();
let anon: APIRequestContext;
let owner: Page;
let ownerName: string;
let clientId: string;
let access: string;
let refresh: string;
let projectId: number;

async function register(name = `Test MCP ${t}`) {
	const res = await anon.post('/oauth/register', {
		data: { client_name: name, redirect_uris: [REDIRECT] }
	});
	expect(res.status()).toBe(201);
	return (await res.json()).client_id as string;
}

/** Owner approves on /oauth/authorize; returns the code from the redirect. */
async function authorize(
	page: Page,
	client: string,
	challenge: string,
	opts: { scope?: string; autoPublish?: boolean; deny?: boolean } = {}
) {
	const u = new URL(`${origin}/oauth/authorize`);
	u.search = new URLSearchParams({
		response_type: 'code',
		client_id: client,
		redirect_uri: REDIRECT,
		code_challenge: challenge,
		code_challenge_method: 'S256',
		state: `st-${t}`,
		resource: `${origin}/mcp`,
		...(opts.scope ? { scope: opts.scope } : {})
	}).toString();
	await page.goto(u.toString());
	await expect(page.getByTestId('consent')).toBeVisible();
	if (opts.autoPublish) await page.getByRole('checkbox').check();
	// The approval redirects to the client's loopback callback; nothing listens there, so catch the request.
	const sent = page.waitForRequest((r) => r.url().startsWith(REDIRECT));
	// Nothing listens there, so the browser lands on its error page; let that finish before the next goto.
	const failed = page.waitForEvent('requestfailed', (r) => r.url().startsWith(REDIRECT));
	await page.getByRole('button', { name: opts.deny ? 'Deny' : 'Approve' }).click();
	const back = new URL((await sent).url());
	await failed;
	await page
		.waitForURL((u) => u.protocol === 'chrome-error:', { waitUntil: 'commit' })
		.catch(() => {});
	expect(back.searchParams.get('state')).toBe(`st-${t}`);
	return back;
}

async function tokens(form: Record<string, string>) {
	return anon.post('/oauth/token', { form });
}

async function rpc(
	token: string,
	method: string,
	params: Record<string, unknown> = {},
	id: number | null = 1
) {
	return anon.post('/mcp', {
		headers: {
			authorization: `Bearer ${token}`,
			accept: 'application/json, text/event-stream',
			'mcp-protocol-version': '2025-06-18'
		},
		data: { jsonrpc: '2.0', ...(id === null ? {} : { id }), method, params }
	});
}
async function call(token: string, name: string, args: Record<string, unknown> = {}) {
	const res = await rpc(token, 'tools/call', { name, arguments: args });
	expect(res.status()).toBe(200);
	const body = await res.json();
	return body.result as {
		isError: boolean;
		structuredContent: Record<string, unknown> & {
			draft?: { id: number; status: string; fields: Record<string, unknown> };
		};
	};
}

async function signedIn(browser: Browser, id: string, name: string) {
	const page = await (await browser.newContext()).newPage();
	await page.goto(`${origin}/auth/mock?id=${id}&name=${encodeURIComponent(name)}&next=/projects`);
	return page;
}

test('discovery: protected resource and authorization server metadata, and /mcp needs auth', async () => {
	anon = await pwRequest.newContext({ baseURL: origin });
	const pr = await (await anon.get('/.well-known/oauth-protected-resource/mcp')).json();
	expect(pr).toMatchObject({ resource: `${origin}/mcp`, authorization_servers: [origin] });
	expect((await (await anon.get('/.well-known/oauth-protected-resource')).json()).resource).toBe(
		`${origin}/mcp`
	);
	const as = await (await anon.get('/.well-known/oauth-authorization-server')).json();
	expect(as).toMatchObject({
		issuer: origin,
		authorization_endpoint: `${origin}/oauth/authorize`,
		token_endpoint: `${origin}/oauth/token`,
		registration_endpoint: `${origin}/oauth/register`,
		code_challenge_methods_supported: ['S256'],
		grant_types_supported: ['authorization_code', 'refresh_token']
	});
	const res = await anon.post('/mcp', {
		data: { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }
	});
	expect(res.status()).toBe(401);
	expect(res.headers()['www-authenticate']).toContain(
		`resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`
	);
	expect((await rpc('not-a-token', 'tools/list')).status()).toBe(401);
	expect((await anon.get('/mcp')).status()).toBe(405);
	// Registration refuses a non-loopback http redirect.
	expect(
		(
			await anon.post('/oauth/register', { data: { redirect_uris: ['http://evil.example/cb'] } })
		).status()
	).toBe(400);
});

test('OAuth: sign in, approve, PKCE code for tokens; a code works once and only with its verifier', async ({
	browser
}) => {
	clientId = await register();
	const { verifier, challenge } = pkce();
	// Signed out: the authorize URL sends you to sign in, then back.
	const stranger = await (await browser.newContext()).newPage();
	await stranger.goto(
		`${origin}/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(REDIRECT)}&code_challenge=${challenge}&code_challenge_method=S256`
	);
	expect(new URL(stranger.url()).pathname).toBe('/login');
	expect(new URL(stranger.url()).searchParams.get('next')).toContain('/oauth/authorize?');

	owner = await signedIn(browser, `mcp-owner-${t}`, `Mcp Owner ${t}`);
	[{ username: ownerName }] =
		await sql`select u.username from oauth_account a join "user" u on u.id = a.user_id where a.provider_user_id = ${`mcp-owner-${t}`}`;
	const made = await owner.request.post('/api/projects', { data: { name: `MCP project ${t}` } });
	projectId = (await made.json()).project.id;

	const back = await authorize(owner, clientId, challenge);
	const code = back.searchParams.get('code')!;
	expect(code).toBeTruthy();

	const wrong = await tokens({
		grant_type: 'authorization_code',
		code,
		code_verifier: pkce().verifier,
		client_id: clientId,
		redirect_uri: REDIRECT
	});
	expect(wrong.status()).toBe(400);
	expect((await wrong.json()).error).toBe('invalid_grant');

	// That failed attempt used the code up: a fresh approval for the real exchange.
	const again = pkce();
	const code2 = (await authorize(owner, clientId, again.challenge)).searchParams.get('code')!;
	const ok = await tokens({
		grant_type: 'authorization_code',
		code: code2,
		code_verifier: again.verifier,
		client_id: clientId,
		redirect_uri: REDIRECT,
		resource: `${origin}/mcp`
	});
	expect(ok.status()).toBe(200);
	const tok = await ok.json();
	expect(tok).toMatchObject({ token_type: 'Bearer', expires_in: 3600, scope: 'drafts' });
	access = tok.access_token;
	refresh = tok.refresh_token;
	const replay = await tokens({
		grant_type: 'authorization_code',
		code: code2,
		code_verifier: again.verifier,
		client_id: clientId
	});
	expect((await replay.json()).error).toBe('invalid_grant');
	void verifier;
});

test('MCP: initialize, list tools (no approve tool), and every tool works', async () => {
	const init = await rpc(access, 'initialize', {
		protocolVersion: '2025-06-18',
		capabilities: {},
		clientInfo: { name: 'e2e', version: '1' }
	});
	const { result } = await init.json();
	expect(result).toMatchObject({
		protocolVersion: '2025-06-18',
		serverInfo: { name: 'postup' },
		capabilities: { tools: {} }
	});
	expect((await rpc(access, 'notifications/initialized', {}, null)).status()).toBe(202);

	const list = (await (await rpc(access, 'tools/list')).json()).result.tools
		.map((x: { name: string }) => x.name)
		.sort();
	expect(list).toEqual([
		'create_postup_draft',
		'create_project_draft',
		'create_update_draft',
		'edit_draft',
		'get_draft',
		'list_drafts',
		'list_my_projects',
		'list_places',
		'request_media_upload',
		'withdraw_draft'
	]);
	expect(list.some((n: string) => /approve|accept|publish/.test(n))).toBe(false);
	const nope = await (
		await rpc(access, 'tools/call', { name: 'approve_draft', arguments: { id: 1 } })
	).json();
	expect(nope.error.code).toBe(-32602);

	const projects = await call(access, 'list_my_projects');
	expect((projects.structuredContent.projects as { id: number }[]).map((p) => p.id)).toContain(
		projectId
	);

	const created = await call(access, 'create_project_draft', {
		name: `MCP draft ${t}`,
		shortDescription: 'From MCP'
	});
	expect(created.isError).toBe(false);
	expect(created.structuredContent.draft!.status).toBe('pending');
	const update = await call(access, 'create_update_draft', {
		projectId,
		body: `MCP update ${t}`,
		pitch: 'Shipped from MCP'
	});
	expect(update.structuredContent.draft!.status).toBe('pending');

	const [cafe] = await sql<{ id: number }[]>`select id from place order by id limit 1`;
	const places = await call(access, 'list_places');
	expect(Array.isArray(places.structuredContent.places)).toBe(true);
	const postup = await call(access, 'create_postup_draft', {
		placeId: cafe.id,
		activity: `MCP session ${t}`,
		startedAt: new Date(Date.now() - 5 * 3600e3).toISOString(),
		hours: 2
	});
	expect(postup.structuredContent.draft!.status).toBe('pending');
	const future = await call(access, 'create_postup_draft', {
		placeId: cafe.id,
		activity: 'x',
		startedAt: new Date(Date.now() + 3600e3).toISOString()
	});
	expect(future.isError).toBe(true);

	const id = created.structuredContent.draft!.id;
	const edited = await call(access, 'edit_draft', {
		id,
		fields: { name: `MCP draft edited ${t}` }
	});
	expect(edited.structuredContent.draft!.fields.name).toBe(`MCP draft edited ${t}`);
	const got = await call(access, 'get_draft', { id });
	expect(got.structuredContent.draft!.fields.name).toBe(`MCP draft edited ${t}`);
	const drafts = await call(access, 'list_drafts', { status: 'pending' });
	expect((drafts.structuredContent.drafts as unknown[]).length).toBe(3);
	const gone = await call(access, 'withdraw_draft', { id: postup.structuredContent.draft!.id });
	expect(gone.structuredContent.draft!.status).toBe('withdrawn');

	// The owner sees them on /drafts, labelled with the client's name.
	await owner.goto(`${origin}/drafts`);
	await expect(owner.getByTestId('drafts-active').getByTestId('draft-group-row')).toHaveCount(2);
	await owner.locator(`[data-group="d${id}"]`).click();
	await expect(owner.getByTestId('draft-review')).toContainText(`Suggested by Test MCP ${t}`);
	// Nothing is public yet.
	expect(await (await anon.get('/api/projects')).text()).not.toContain(`MCP draft edited ${t}`);
	// The MCP token is not a session: it can't reach the owner's review endpoints.
	const asAgent = await pwRequest.newContext({
		baseURL: origin,
		extraHTTPHeaders: { authorization: `Bearer ${access}` }
	});
	expect((await asAgent.post(`/api/drafts/${id}`, { data: { action: 'accept' } })).status()).toBe(
		401
	);
	await asAgent.dispose();
});

test('scopes: a read grant cannot draft; an updates grant drafts updates only', async () => {
	const read = pkce();
	const code = (
		await authorize(owner, clientId, read.challenge, { scope: 'read' })
	).searchParams.get('code')!;
	const r = await (
		await tokens({
			grant_type: 'authorization_code',
			code,
			code_verifier: read.verifier,
			client_id: clientId
		})
	).json();
	expect(r.scope).toBe('read');
	expect((await call(r.access_token, 'list_my_projects')).isError).toBe(false);
	const refused = await call(r.access_token, 'create_project_draft', { name: 'no' });
	expect(refused.isError).toBe(true);
	expect(String(refused.structuredContent.error)).toMatch(/read-only/);
	expect(
		(await call(r.access_token, 'create_update_draft', { projectId, body: 'no' })).isError
	).toBe(true);

	const up = pkce();
	const code2 = (
		await authorize(owner, clientId, up.challenge, { scope: 'updates' })
	).searchParams.get('code')!;
	const u = await (
		await tokens({
			grant_type: 'authorization_code',
			code: code2,
			code_verifier: up.verifier,
			client_id: clientId
		})
	).json();
	expect((await call(u.access_token, 'create_project_draft', { name: 'no' })).isError).toBe(true);
	expect(
		(await call(u.access_token, 'create_update_draft', { projectId, body: `updates-only ${t}` }))
			.isError
	).toBe(false);
});

test('publish without review on the consent screen applies to that grant', async () => {
	const p = pkce();
	const code = (
		await authorize(owner, clientId, p.challenge, { autoPublish: true })
	).searchParams.get('code')!;
	const g = await (
		await tokens({
			grant_type: 'authorization_code',
			code,
			code_verifier: p.verifier,
			client_id: clientId
		})
	).json();
	const live = await call(g.access_token, 'create_update_draft', {
		projectId,
		body: `MCP live ${t}`
	});
	expect(live.structuredContent.status).toBe('published');
	expect(await (await anon.get(`/api/projects/${projectId}`)).text()).toContain(`MCP live ${t}`);
});

test('refresh rotates tokens; revoking the grant ends access and refresh', async () => {
	const r1 = await tokens({
		grant_type: 'refresh_token',
		refresh_token: refresh,
		client_id: clientId
	});
	expect(r1.status()).toBe(200);
	const next = await r1.json();
	expect(next.refresh_token).not.toBe(refresh);
	expect(
		(
			await (
				await tokens({ grant_type: 'refresh_token', refresh_token: refresh, client_id: clientId })
			).json()
		).error
	).toBe('invalid_grant');
	expect((await call(next.access_token, 'list_drafts')).isError).toBe(false);

	// Revoke from the owner's settings (the grant is an agent token).
	const list = await (await owner.request.get('/api/agent/tokens')).json();
	const grants = list.tokens.filter(
		(x: { mcp: boolean; revokedAt: string | null }) => x.mcp && !x.revokedAt
	);
	expect(grants.length).toBeGreaterThan(0);
	for (const g of grants)
		expect((await owner.request.delete('/api/agent/tokens', { data: { id: g.id } })).ok()).toBe(
			true
		);
	expect((await rpc(next.access_token, 'tools/list')).status()).toBe(401);
	expect((await rpc(access, 'tools/list')).status()).toBe(401);
	expect(
		(
			await (
				await tokens({
					grant_type: 'refresh_token',
					refresh_token: next.refresh_token,
					client_id: clientId
				})
			).json()
		).error
	).toBe('invalid_grant');
});

test('the token exchange works as a form post with no Origin (how Claude Code sends it); cross-site forms stay refused', async ({
	browser
}) => {
	const page = await signedIn(browser, `mcp-form-${t}`, `Form ${t}`);
	const p = pkce();
	const code = (await authorize(page, clientId, p.challenge)).searchParams.get('code')!;
	// Node's fetch, like an MCP client: urlencoded, no Origin, no cookies.
	const res = await fetch(`${origin}/oauth/token`, {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
		body: new URLSearchParams({
			grant_type: 'authorization_code',
			code,
			code_verifier: p.verifier,
			client_id: clientId,
			redirect_uri: REDIRECT
		}).toString()
	});
	expect(res.status).toBe(200);
	const tok = await res.json();
	expect(tok.access_token).toBeTruthy();
	const revoke = await fetch(`${origin}/oauth/revoke`, {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: `token=${tok.refresh_token}`
	});
	expect(revoke.status).toBe(200);

	// The consent form and app forms still refuse a cross-site post, with the owner's cookies attached.
	const evil = { origin: 'https://evil.example' };
	const consent = await page.request.post('/oauth/authorize', {
		headers: evil,
		form: {
			response_type: 'code',
			client_id: clientId,
			redirect_uri: REDIRECT,
			code_challenge: p.challenge,
			code_challenge_method: 'S256',
			decision: 'approve'
		},
		maxRedirects: 0
	});
	expect(consent.status()).toBe(403);
	expect(await consent.text()).toContain('Cross-site POST form submissions are forbidden');
	const appForm = await page.request.post('/api/projects', {
		headers: evil,
		multipart: { name: `CSRF ${t}` }
	});
	expect(appForm.status()).toBe(403);
	const noOrigin = await fetch(`${origin}/oauth/authorize`, {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: 'decision=approve',
		redirect: 'manual'
	});
	expect(noOrigin.status).toBe(403);
	// Same-origin forms still work.
	const own = await page.request.post('/api/projects', {
		headers: { origin },
		multipart: { name: `Own form ${t}` }
	});
	expect(own.status()).toBe(201);
	await sql`update project set hidden = true where name = ${`Own form ${t}`}`;
});

test('deleting the account ends its MCP access and refresh at once', async ({ browser }) => {
	const page = await signedIn(browser, `mcp-leaver-${t}`, `Leaver ${t}`);
	const p = pkce();
	const code = (await authorize(page, clientId, p.challenge)).searchParams.get('code')!;
	const g = await (
		await tokens({
			grant_type: 'authorization_code',
			code,
			code_verifier: p.verifier,
			client_id: clientId
		})
	).json();
	expect((await rpc(g.access_token, 'tools/list')).status()).toBe(200);
	// A second code, approved but not exchanged yet, must not outlive the account either.
	const p2 = pkce();
	const pending = (await authorize(page, clientId, p2.challenge)).searchParams.get('code')!;

	expect((await page.request.delete('/api/me')).ok()).toBe(true);
	expect((await rpc(g.access_token, 'tools/list')).status()).toBe(401);
	expect(
		(
			await (
				await tokens({
					grant_type: 'refresh_token',
					refresh_token: g.refresh_token,
					client_id: clientId
				})
			).json()
		).error
	).toBe('invalid_grant');
	expect(
		(
			await (
				await tokens({
					grant_type: 'authorization_code',
					code: pending,
					code_verifier: p2.verifier,
					client_id: clientId
				})
			).json()
		).error
	).toBe('invalid_grant');
});

test('the admin page counts MCP calls per grant, with no content', async ({ browser }) => {
	const admin = await signedIn(browser, 'admin-fixed', 'adminmock');
	const data = await (await admin.request.get('/api/admin/activity')).json();
	const row = data.mcp.find((m: { label: string }) => m.label === `Test MCP ${t}`);
	expect(row.calls).toBeGreaterThanOrEqual(10);
	expect(JSON.stringify(data.mcp)).not.toContain(ownerName);
	await sql`update project set hidden = true where name like ${`MCP %${t}%`} or name = ${`MCP project ${t}`}`;
	await anon.dispose();
});
