import {
	expect,
	request as pwRequest,
	test,
	type APIRequestContext,
	type Page
} from '@playwright/test';
import postgres from 'postgres';
import { readHub } from '../scripts/verify/hub-env.mjs';

/**
 * Agent drafts (docs/agent-drafts.md): an agent stages, the owner approves, edits or rejects,
 * and nothing staged is public before that.
 */

const hub = readHub(process.cwd());
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
test.describe.configure({ mode: 'serial' });
test.skip(() => process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
test.afterAll(async () => {
	await sql.end();
});

type Owner = { page: Page; username: string; userId: string };

async function signIn(page: Page, id: string, name: string): Promise<Owner> {
	await page.goto(
		`${hub.testOrigin}/auth/mock?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}&next=/projects`
	);
	const [row] = await sql<{ username: string; user_id: string }[]>`
		select u.username, u.id as user_id from oauth_account a join "user" u on u.id = a.user_id where a.provider_user_id = ${id}`;
	return { page, username: row.username, userId: row.user_id };
}

async function mint(
	owner: Owner,
	scope: 'projects' | 'status',
	extra: Record<string, unknown> = {}
): Promise<{ token: string; id: string }> {
	const res = await owner.page.request.post('/api/agent/tokens', { data: { scope, ...extra } });
	expect(res.status()).toBe(200);
	const { token, agentSessionId } = await res.json();
	const [row] = await sql<
		{ id: string }[]
	>`select id from agent_token where agent_session_id = ${agentSessionId}`;
	return { token, id: row.id };
}

async function agent(token: string): Promise<APIRequestContext> {
	return pwRequest.newContext({
		baseURL: hub.testOrigin,
		extraHTTPHeaders: { authorization: `Bearer ${token}` }
	});
}

const t = Date.now();
const SECRET = `zq${t}draft`;
let owner: Owner;
let projectId: number;
let placeId: number;
let projectsToken: string;
let statusToken: string;
let projectsTokenId: string;
const drafts: Record<string, number> = {};

test('an agent stages a project, a change, an update and a past postup, each as a pending draft', async ({
	browser
}) => {
	const page = await (await browser.newContext()).newPage();
	owner = await signIn(page, `drafts-owner-${t}`, `Draft Owner ${t}`);
	const made = await page.request.post('/api/projects', {
		data: { name: `Owner project ${t}`, shortDescription: 'Real one' }
	});
	expect(made.status()).toBe(201);
	projectId = (await made.json()).project.id;
	const [cafe] = await sql<{ id: number }[]>`select id from place order by id limit 1`;
	placeId = cafe.id;
	await sql`insert into post (name, activity, location, latitude, longitude, hours, created_at, start_time, ends_at, status, place_id, user_id)
		select ${owner.username}, 'old session', name, latitude, longitude, 2, now() - interval '3 days', now() - interval '3 days', now() - interval '3 days' + interval '2 hours', 'ended', id, ${owner.userId}
		from place where id = ${placeId}`;

	({ token: projectsToken, id: projectsTokenId } = await mint(owner, 'projects', {
		label: 'Claude for projects'
	}));
	({ token: statusToken } = await mint(owner, 'status'));
	const api = await agent(projectsToken);

	const places = await (await api.get('/api/agent/places')).json();
	expect(places.places.map((p: { id: number }) => p.id)).toContain(placeId);

	const create = await api.post('/api/agent/projects?live=1', {
		data: { name: `Draft project ${SECRET}`, shortDescription: `pitch ${SECRET}`, live: true }
	});
	expect(create.status()).toBe(202);
	drafts.create = (await create.json()).draft.id;

	const change = await api.patch(`/api/agent/projects/${projectId}`, {
		data: { shortDescription: `changed ${SECRET}` }
	});
	expect(change.status()).toBe(202);
	drafts.update = (await change.json()).draft.id;

	const update = await api.post(`/api/agent/projects/${projectId}/updates`, {
		data: { pitch: `Shipped ${t}`, notes: `update ${SECRET}` }
	});
	expect(update.status()).toBe(202);
	drafts.status = (await update.json()).draft.id;

	const postup = await api.post('/api/agent/postups', {
		data: {
			placeId,
			activity: `postup ${SECRET}`,
			startedAt: new Date(Date.now() - 26 * 3600e3).toISOString(),
			hours: 3,
			projectId
		}
	});
	expect(postup.status()).toBe(202);
	drafts.postup = (await postup.json()).draft.id;

	const future = await api.post('/api/agent/postups', {
		data: { placeId, activity: 'later', startedAt: new Date(Date.now() + 3600e3).toISOString() }
	});
	expect(future.status()).toBe(400);
	expect((await future.json()).error).toMatch(/past sessions only/);

	const rows =
		await sql`select status from project_change where id in ${sql(Object.values(drafts))}`;
	expect(rows.every((r) => r.status === 'pending')).toBe(true);
	await api.dispose();
});

test('nothing staged is public: every listing, page and OpenGraph tag, signed out and as another user', async ({
	browser
}) => {
	const anon = await pwRequest.newContext({ baseURL: hub.testOrigin });
	const otherPage = await (await browser.newContext()).newPage();
	await signIn(otherPage, `drafts-other-${t}`, `Other ${t}`);
	const other = otherPage.request;
	const paths = [
		'/api/projects',
		`/api/projects/${projectId}`,
		`/api/projects/${projectId}/updates`,
		'/api/feed',
		'/api/home',
		'/api/nearby',
		`/api/places/${placeId}`,
		`/api/profiles/${owner.username}`,
		`/api/people/${owner.userId}`,
		'/api/activity',
		'/api/projects/agent',
		'/',
		'/projects',
		'/projects?tab=browse',
		`/projects/${projectId}`,
		`/u/${owner.username}`,
		`/places/${placeId}`,
		'/nearby'
	];
	for (const ctx of [anon, other]) {
		for (const p of paths) {
			const res = await ctx.get(p);
			const body = await res.text();
			expect(body, `${p} leaks a draft`).not.toContain(SECRET);
		}
	}
	expect((await anon.get('/api/drafts')).status()).toBe(401);
	const theirs = await (await other.get('/api/drafts')).json();
	expect(theirs.pending).toHaveLength(0);
	expect(
		(await other.post(`/api/drafts/${drafts.create}`, { data: { action: 'accept' } })).status()
	).toBe(404);
	await anon.dispose();
});

test('an agent can never approve, and can only touch its own drafts', async () => {
	const api = await agent(projectsToken);
	expect(
		(await api.post(`/api/drafts/${drafts.create}`, { data: { action: 'accept' } })).status()
	).toBe(401);
	expect(
		(
			await api.post(`/api/projects/changes/${drafts.create}`, { data: { action: 'accept' } })
		).status()
	).toBe(401);
	expect((await api.get('/api/drafts')).status()).toBe(401);
	const status = await agent(statusToken);
	// Another token of the same owner can't see or edit this token's drafts.
	expect((await status.get(`/api/agent/drafts/${drafts.create}`)).status()).toBe(404);
	expect(
		(await status.patch(`/api/agent/drafts/${drafts.create}`, { data: { name: 'x' } })).status()
	).toBe(404);
	await api.dispose();
	await status.dispose();
});

test('scopes: a status token writes updates only; covers need publish without review', async () => {
	const status = await agent(statusToken);
	expect((await status.post('/api/agent/projects', { data: { name: 'nope' } })).status()).toBe(403);
	expect(
		(await status.patch(`/api/agent/projects/${projectId}`, { data: { name: 'nope' } })).status()
	).toBe(403);
	expect(
		(
			await status.post('/api/agent/postups', {
				data: { placeId, activity: 'x', startedAt: new Date().toISOString() }
			})
		).status()
	).toBe(403);
	const ok = await status.post(`/api/agent/projects/${projectId}/status`, {
		data: { body: `status draft ${SECRET}` }
	});
	expect(ok.status()).toBe(202);
	const extraId = (await ok.json()).draft.id;
	const api = await agent(projectsToken);
	const cover = await api.post(`/api/agent/projects/${projectId}/cover`, {
		multipart: { cover: { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') } }
	});
	expect(cover.status()).toBe(403);
	// Someone else's project: not found.
	const [elsewhere] = await sql<
		{ id: number }[]
	>`select id from project where user_id is distinct from ${owner.userId} order by id limit 1`;
	if (elsewhere)
		expect(
			(await api.patch(`/api/agent/projects/${elsewhere.id}`, { data: { name: 'x' } })).status()
		).toBe(404);
	await api.dispose();
	await status.dispose();
	// Withdraw the extra status draft so the counts below stay simple.
	const s2 = await agent(statusToken);
	await s2.delete(`/api/agent/drafts/${extraId}`);
	await s2.dispose();
});

test('the agent edits its draft; after the owner edits, the agent gets 409; withdraw still works', async () => {
	const api = await agent(projectsToken);
	const edit = await api.patch(`/api/agent/drafts/${drafts.status}`, {
		data: { body: `agent edit ${SECRET}` }
	});
	expect(edit.status()).toBe(200);
	const after = (await edit.json()).draft;
	expect(after.fields.body).toBe(`agent edit ${SECRET}`);
	expect(after.revisions.at(-1)).toMatchObject({ by: 'agent', fields: ['body'] });

	const save = await owner.page.request.post(`/api/drafts/${drafts.status}`, {
		data: { action: 'save', edits: { title: `Owner title ${t}` } }
	});
	expect(save.status()).toBe(200);
	const refused = await api.patch(`/api/agent/drafts/${drafts.status}`, {
		data: { body: 'agent overwrite' }
	});
	expect(refused.status()).toBe(409);
	expect((await refused.json()).error).toMatch(/owner has edited/);
	const [row] = await sql`select payload from project_change where id = ${drafts.status}`;
	expect(row.payload.title).toBe(`Owner title ${t}`);
	expect(row.payload.body).toBe(`agent edit ${SECRET}`);

	// A throwaway draft to withdraw.
	const extra = await api.post('/api/agent/projects', { data: { name: `Withdraw me ${t}` } });
	const id = (await extra.json()).draft.id;
	expect((await api.delete(`/api/agent/drafts/${id}`)).status()).toBe(200);
	expect((await api.patch(`/api/agent/drafts/${id}`, { data: { name: 'again' } })).status()).toBe(
		409
	);
	expect(
		(await owner.page.request.post(`/api/drafts/${id}`, { data: { action: 'accept' } })).status()
	).toBe(409);
	await api.dispose();
});

test('the owner sees the drafts with a badge, edits then approves, and rejects', async () => {
	const page = owner.page;
	await page.goto(`${hub.testOrigin}/projects`);
	// Desktop shows a Drafts link in the rail; the phone tab bar shows a dot on Projects.
	await expect(page.getByTestId('rail-drafts')).toContainText('Drafts (4)');
	await expect(page.getByTestId('drafts-card')).toBeVisible();
	await expect(page.getByTestId('drafts-link')).toHaveCount(0);
	await page.goto(`${hub.testOrigin}/drafts`);
	// One row per project: the new project, the existing project (an edit and an update), past postups.
	const rows = page.getByTestId('drafts-active').getByTestId('draft-group-row');
	await expect(rows).toHaveCount(3);
	await expect(page.locator(`[data-group="p${projectId}"] [data-testid="group-counts"]`)).toHaveText('1 project edit · 1 update');

	// Edit then approve the new project.
	await page.locator(`[data-group="d${drafts.create}"]`).click();
	await expect(page.getByTestId('draft-review')).toContainText('Claude for projects');
	await page.getByTestId('project-name').fill(`Approved project ${t}`);
	await page.getByTestId('approve-project').click();
	await expect(page.getByTestId('project-draft-done')).toHaveAttribute('data-status', 'applied');
	const [made] =
		await sql`select p.name, c.edits, c.status from project p join project_change c on c.target_project_id = p.id where c.id = ${drafts.create}`;
	expect(made).toMatchObject({ name: `Approved project ${t}`, status: 'applied' });
	expect(made.edits.name).toBe(`Approved project ${t}`);
	const anon = await pwRequest.newContext({ baseURL: hub.testOrigin });
	expect(await (await anon.get('/api/projects')).text()).toContain(`Approved project ${t}`);

	// The existing project: reject the change (shown as a diff); the project keeps its description.
	await page.goto(`${hub.testOrigin}/drafts/p${projectId}`);
	const edit = page.locator(`[data-testid="project-edit"][data-draft-id="${drafts.update}"]`);
	await expect(edit.locator('td.old')).toContainText('Real one');
	await edit.getByTestId('reject-edit').click();
	await expect(edit).toHaveCount(0);
	const [p] = await sql`select short_description from project where id = ${projectId}`;
	expect(p.short_description).toBe('Real one');
	const api = await agent(projectsToken);
	expect(
		(
			await api.patch(`/api/agent/drafts/${drafts.update}`, { data: { shortDescription: 'x' } })
		).status()
	).toBe(409);
	await api.dispose();

	// Approve the update (the owner edited it earlier), then the past postup.
	const upd = page.locator(`[data-testid="update-draft"][data-draft-id="${drafts.status}"]`);
	await expect(upd.getByTestId('edited-by')).toHaveText('Edited by you');
	await upd.getByTestId('approve').click();
	await expect(page.locator(`[data-testid="update-draft-done"][data-draft-id="${drafts.status}"]`)).toHaveAttribute('data-status', 'applied');
	await page.goto(`${hub.testOrigin}/drafts/postups`);
	await page.locator(`[data-testid="postup-draft"][data-draft-id="${drafts.postup}"]`).getByRole('button', { name: 'Approve' }).click();
	await expect(page.getByTestId('review-message')).toContainText('approved');
	await page.goto(`${hub.testOrigin}/drafts`);
	await expect(page.getByTestId('drafts-empty')).toBeVisible();
	const [u] =
		await sql`select title, body from project_status where project_id = ${projectId} order by id desc limit 1`;
	expect(u).toMatchObject({ title: `Owner title ${t}`, body: `agent edit ${SECRET}` });
	const [pu] =
		await sql`select status, ends_at <= now() as over, project_id from post where activity = ${`postup ${SECRET}`}`;
	expect(pu).toMatchObject({ status: 'ended', over: true, project_id: projectId });
	expect(await (await anon.get(`/api/projects/${projectId}`)).text()).toContain(
		`agent edit ${SECRET}`
	);
	await anon.dispose();
});

test('publish without review: the update goes live at once, shows as published, and can be undone', async () => {
	const set = await owner.page.request.patch('/api/agent/tokens', {
		data: { id: projectsTokenId, autoPublish: true }
	});
	expect(set.status()).toBe(200);
	const api = await agent(projectsToken);
	const text = `auto ${SECRET} live`;
	const res = await api.post(`/api/agent/projects/${projectId}/status`, {
		data: { body: text, pitch: 'Auto shipped' }
	});
	expect(res.status()).toBe(201);
	const anon = await pwRequest.newContext({ baseURL: hub.testOrigin });
	expect(await (await anon.get(`/api/projects/${projectId}`)).text()).toContain(text);
	// Projects are still drafts even with the setting on.
	expect(
		(await api.post('/api/agent/projects', { data: { name: `Still a draft ${t}` } })).status()
	).toBe(202);

	const page = owner.page;
	await page.goto(`${hub.testOrigin}/drafts`);
	const published = page.getByTestId('published').filter({ hasText: text });
	await expect(published).toContainText('Published by agent');
	await published.getByRole('button', { name: 'Unpublish' }).click();
	await expect(page.getByTestId('published').filter({ hasText: text })).toContainText(
		'Unpublished'
	);
	expect(await (await anon.get(`/api/projects/${projectId}`)).text()).not.toContain(text);
	await anon.dispose();
	await api.dispose();
	await sql`update project set hidden = true where user_id = ${owner.userId}`;
});
