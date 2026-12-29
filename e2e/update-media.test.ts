import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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
 * Tweet-style updates with pictures and videos (docs/update-media.md): direct uploads on the
 * hub's local disk path, the card at phone and desktop width, "Read more", old markdown images,
 * agent uploads, and update drafts grouped under a project draft (approve, reject, edit).
 */

const hub = readHub(process.cwd());
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
test.describe.configure({ mode: 'serial' });
test.skip(() => process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
test.afterAll(async () => {
	await sql.end();
});

const FIX = join(process.cwd(), 'e2e/fixtures/media');
const clip = readFileSync(join(FIX, 'clip.mp4'));
const hevc = readFileSync(join(FIX, 'hevc.mp4'));
const square = readFileSync(join(FIX, 'square.png'));
const GPS = 'GPSLatitude 34.0522 N GPSLongitude 118.2437 W';

/** The plain JPEG fixture with an EXIF block carrying a GPS marker, like a phone photo. */
function phonePhoto(): Buffer {
	const plain = readFileSync(join(FIX, 'photo-plain.jpg'));
	const tiff = Buffer.concat([
		Buffer.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0]),
		Buffer.from(GPS, 'latin1')
	]);
	const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
	const len = body.length + 2;
	const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, len >> 8, len & 255]), body]);
	return Buffer.concat([plain.subarray(0, 2), app1, plain.subarray(2)]);
}

type Owner = { page: Page; username: string; userId: string };
async function signIn(page: Page, id: string, name: string, next = '/projects'): Promise<Owner> {
	await page.goto(
		`${hub.testOrigin}/auth/mock?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}&next=${encodeURIComponent(next)}`
	);
	const [row] = await sql<{ username: string; user_id: string }[]>`
		select u.username, u.id as user_id from oauth_account a join "user" u on u.id = a.user_id where a.provider_user_id = ${id}`;
	return { page, username: row.username, userId: row.user_id };
}

async function agentFor(owner: Owner, scope: 'projects' | 'status' = 'projects'): Promise<APIRequestContext> {
	const res = await owner.page.request.post('/api/agent/tokens', { data: { scope } });
	expect(res.status()).toBe(200);
	const { token } = await res.json();
	return pwRequest.newContext({ baseURL: hub.testOrigin, extraHTTPHeaders: { authorization: `Bearer ${token}` } });
}

/** The agent flow: ask for a ticket, PUT the bytes, return the URL for `media`. */
async function upload(api: APIRequestContext, bytes: Buffer, contentType: string, path = '/api/agent/media'): Promise<string> {
	const t = await api.post(path, { data: { filename: 'f', contentType, size: bytes.length } });
	expect(t.status(), await t.text()).toBe(201);
	const ticket = await t.json();
	expect(ticket.upload.method).toBe('PUT');
	const put = await api.fetch(ticket.upload.url, { method: 'PUT', headers: ticket.upload.headers, data: bytes });
	expect(put.status(), await put.text()).toBe(200);
	return ticket.url as string;
}

const t = Date.now();
let owner: Owner;
let projectId: number;

test('owner posts an update with a picture and a video; it shows as a tweet card at phone and desktop width', async ({
	browser
}) => {
	const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
	const page = await ctx.newPage();
	owner = await signIn(page, `media-owner-${t}`, `Media Owner ${t}`);
	const made = await page.request.post('/api/projects', { data: { name: `Media project ${t}`, shortDescription: 'Pictures' } });
	expect(made.status()).toBe(201);
	projectId = (await made.json()).project.id;

	await page.goto(`/projects/${projectId}/update`);
	await page.waitForLoadState('networkidle');
	await page.getByTestId('pitch').fill('Cards with pictures');
	await page.getByTestId('notes').fill(`Updates read like tweets now ${t}. One picture, one short video.`);
	await page.getByTestId('media-input').setInputFiles([
		{ name: 'phone.jpg', mimeType: 'image/jpeg', buffer: phonePhoto() },
		{ name: 'clip.mp4', mimeType: 'video/mp4', buffer: clip }
	]);
	await expect(page.getByTestId('media-uploading')).toHaveCount(0, { timeout: 20_000 });
	await page.getByTestId('article-toggle').locator('summary').click();
	await page.getByTestId('article-title').fill('How the cards work');
	await page.getByTestId('article').fill(`The **full story** ${t}.\n\n- one\n- two`);
	await page.getByTestId('post-update').click();
	await expect(page.getByTestId('project-page')).toBeVisible();

	const card = page.getByTestId('update-card').filter({ hasText: `Updates read like tweets now ${t}` });
	await expect(card).toBeVisible();
	const img = card.getByTestId('update-image');
	const video = card.getByTestId('update-video');
	await expect(img).toHaveCount(1);
	await expect(video).toHaveCount(1);
	// Space is reserved before the media loads (no layout shift).
	expect(await img.getAttribute('width')).toBe('1200');
	expect(await img.getAttribute('height')).toBe('800');
	expect(await video.getAttribute('width')).toBe('640');
	expect(await video.getAttribute('playsinline')).not.toBeNull();
	expect(await video.evaluate((v: HTMLVideoElement) => v.muted && v.controls)).toBe(true);

	// The stored photo has no location in it.
	const src = (await img.getAttribute('src'))!;
	expect(src).toMatch(/^\/uploads\/media\/[A-Za-z0-9_-]+\.jpg$/);
	const stored = await (await page.request.get(src)).body();
	expect(stored.includes(Buffer.from('GPSLatitude', 'latin1'))).toBe(false);
	expect(stored.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));

	// Phone width: nothing wider than the screen.
	const box = await card.boundingBox();
	expect(box!.width).toBeLessThanOrEqual(390);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// Read more opens the article in place.
	await expect(card.getByTestId('update-article')).toBeHidden();
	await card.getByTestId('read-more').locator('summary').click();
	await expect(card.getByTestId('update-article')).toBeVisible();
	await expect(card.getByTestId('update-article').locator('strong')).toHaveText('full story');
	await expect(card.getByTestId('update-article').locator('h3')).toHaveText('How the cards work');

	// Tap the picture to see it large.
	await img.click();
	await expect(page.getByTestId('lightbox')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('lightbox')).toBeHidden();

	// Desktop width, light and dark.
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(card).toBeVisible();
	await page.goto(`/projects/${projectId}?theme=night`);
	await expect(page.getByTestId('update-card').first()).toBeVisible();

	const api = await (await page.request.get(`/api/projects/${projectId}`)).json();
	const u = api.updates[0];
	expect(u.card.media.map((m: { kind: string }) => m.kind)).toEqual(['image', 'video']);
	expect(u.card.article).toContain('full story');
});

test('an old update with a markdown image still shows its picture', async ({ page }) => {
	await sql`insert into project_status (project_id, pitch, body, occurred_at, created_at)
		values (${projectId}, 'Old style', ${`Legacy text ${t}\n\n![](/uploads/projects/13/a2aff4d36c74fc56.png)`}, now() - interval '2 days', now())`;
	await page.goto(`/projects/${projectId}`);
	const card = page.getByTestId('update-card').filter({ hasText: `Legacy text ${t}` });
	await expect(card).toBeVisible();
	await expect(card.getByTestId('update-image')).toHaveAttribute('src', '/uploads/projects/13/a2aff4d36c74fc56.png');
	await expect(card.getByTestId('update-text')).not.toContainText('![]');
});

test('media must be a real file of the right type on our storage', async () => {
	const api = await agentFor(owner);
	// Declared PNG, actually text: refused when a draft uses it.
	const fake = await upload(api, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/png');
	const bad = await api.post(`/api/agent/projects/${projectId}/status`, { data: { body: 'x', media: [{ url: fake }] } });
	expect(bad.status()).toBe(400);
	expect((await bad.json()).error).toMatch(/not a image\/png|really/);
	// HEVC is not H.264.
	const h265 = await upload(api, hevc, 'video/mp4');
	const bad2 = await api.post(`/api/agent/projects/${projectId}/status`, { data: { body: 'x', media: [{ url: h265 }] } });
	expect(bad2.status()).toBe(400);
	expect((await bad2.json()).error).toMatch(/H\.264/);
	// Someone else's URL, or any outside URL.
	const outside = await api.post(`/api/agent/projects/${projectId}/status`, {
		data: { body: 'x', media: [{ url: 'https://example.com/cat.jpg' }] }
	});
	expect(outside.status()).toBe(400);
	// Types and sizes are checked before any upload.
	expect((await api.post('/api/agent/media', { data: { contentType: 'image/svg+xml', size: 10 } })).status()).toBe(400);
	expect((await api.post('/api/agent/media', { data: { contentType: 'video/mp4', size: 26 * 1024 * 1024 } })).status()).toBe(413);
	// A local PUT link works once.
	const tk = await (await api.post('/api/agent/media', { data: { contentType: 'image/png', size: square.length } })).json();
	expect((await api.fetch(tk.upload.url, { method: 'PUT', headers: tk.upload.headers, data: square })).status()).toBe(200);
	expect((await api.fetch(tk.upload.url, { method: 'PUT', headers: tk.upload.headers, data: square })).status()).toBe(403);
	// Exactly the declared size: more or less is refused, and nothing is stored.
	const tk2 = await (await api.post('/api/agent/media', { data: { contentType: 'image/png', size: square.length } })).json();
	const big = Buffer.concat([square, Buffer.alloc(1024)]);
	expect((await api.fetch(tk2.upload.url, { method: 'PUT', headers: tk2.upload.headers, data: big })).status()).toBe(413);
	const tk3 = await (await api.post('/api/agent/media', { data: { contentType: 'image/png', size: square.length } })).json();
	expect((await api.fetch(tk3.upload.url, { method: 'PUT', headers: tk3.upload.headers, data: square.subarray(0, 100) })).status()).toBe(400);
	await api.dispose();
});

test('a user can start 50 uploads a day; the 51st is refused', async ({ browser }) => {
	const page = await (await browser.newContext()).newPage();
	await signIn(page, `media-limit-${t}`, `Limit ${t}`);
	for (let i = 0; i < 50; i++) {
		const r = await page.request.post('/api/media/uploads', { data: { contentType: 'image/png', size: 10 } });
		expect(r.status(), `upload ${i + 1}`).toBe(201);
	}
	const over = await page.request.post('/api/media/uploads', { data: { contentType: 'image/png', size: 10 } });
	expect(over.status()).toBe(429);
	expect((await over.json()).error).toMatch(/50 files a day/);
});

test('an agent drafts a project with its updates; the owner approves the group and removes one picture', async ({
	browser
}) => {
	const api = await agentFor(owner);
	const pic1 = await upload(api, square, 'image/png');
	const pic2 = await upload(api, phonePhoto(), 'image/jpeg');
	const vid = await upload(api, clip, 'video/mp4');
	const proj = await api.post('/api/agent/projects', { data: { name: `Group project ${t}`, shortDescription: 'With history' } });
	expect(proj.status()).toBe(202);
	const projectDraft = (await proj.json()).draft.id as number;
	const first = await api.post(`/api/agent/drafts/${projectDraft}/updates`, {
		data: { body: `First playable ${t}`, occurredAt: '2026-12-20T10:00:00Z', media: [{ url: pic1, alt: 'bars' }, { url: pic2 }] }
	});
	expect(first.status(), await first.text()).toBe(202);
	const firstDraft = await first.json();
	expect(firstDraft.draft.projectDraftId).toBe(projectDraft);
	expect(firstDraft.draft.projectId).toBeNull();
	const second = await api.post(`/api/agent/drafts/${projectDraft}/updates`, {
		data: { body: `Video demo ${t}`, article: 'Long **story**', media: [{ url: vid, poster: pic1 }] }
	});
	expect(second.status()).toBe(202);

	// The update can't be approved before its project.
	const early = await owner.page.request.post(`/api/drafts/${firstDraft.draft.id}`, { data: { action: 'accept' } });
	expect(early.status()).toBe(409);
	expect((await early.json()).code).toBe('project_draft_pending');

	const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
	await signIn(page, `media-owner-${t}`, `Media Owner ${t}`, '/drafts');
	await page.waitForLoadState('networkidle');
	const row = page.locator(`[data-group="d${projectDraft}"]`);
	await expect(row.getByTestId('group-counts')).toHaveText('1 project · 2 updates · 2 with media');
	await row.click();
	await expect(page.getByTestId('update-draft')).toHaveCount(2);
	await expect(page.getByTestId('waits-on-project').first()).toBeVisible();
	await expect(page.getByTestId('approve').first()).toBeDisabled();
	// Edit the first update: new text, drop its second picture.
	const firstCard = page.locator(`[data-testid="update-draft"][data-draft-id="${firstDraft.draft.id}"]`);
	await expect(firstCard.getByTestId('update-image')).toHaveCount(2);
	await firstCard.getByTestId('edit').click();
	await firstCard.getByTestId('edit-body').fill(`First playable, edited ${t}`);
	await firstCard.getByTestId('remove-media').nth(1).click();
	await expect(firstCard.getByTestId('update-image')).toHaveCount(1);
	await firstCard.getByTestId('save').click();
	await expect(page.getByTestId('review-message')).toContainText('Saved');
	// Phone width: the group actions stay on screen and nothing scrolls sideways.
	await expect(page.getByTestId('approve-group')).toBeInViewport();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
	await page.getByTestId('approve-group').click();
	await expect(page.getByTestId('review-message')).toContainText('Approved the project and 2 drafts');
	await expect(page.getByTestId('update-draft-done')).toHaveCount(2);

	const [created] = await sql<{ id: number }[]>`select id from project where name = ${`Group project ${t}`}`;
	const rows = await sql<{ body: string; media: { url: string; kind: string; poster?: string }[] | null; article: string | null }[]>`
		select body, media, article from project_status where project_id = ${created.id} order by occurred_at`;
	expect(rows.map((r) => r.body)).toEqual([`First playable, edited ${t}`, `Video demo ${t}`]);
	expect(rows[0].media!.map((m) => m.url)).toEqual([pic1]);
	expect(rows[1].media![0]).toMatchObject({ kind: 'video', poster: pic1 });
	expect(rows[1].article).toBe('Long **story**');
	await page.goto(`/projects/${created.id}`);
	await expect(page.getByTestId('update-card')).toHaveCount(2);
	await expect(page.getByTestId('update-video')).toHaveAttribute('poster', pic1);
	await api.dispose();
});

test('rejecting a project draft withdraws its updates; editing it keeps them attached', async () => {
	const api = await agentFor(owner);
	const a = (await (await api.post('/api/agent/projects', { data: { name: `Rejected ${t}` } })).json()).draft.id;
	const aKid = (await (await api.post(`/api/agent/drafts/${a}/updates`, { data: { body: 'never' } })).json()).draft.id;
	const r = await owner.page.request.post(`/api/drafts/${a}`, { data: { action: 'reject' } });
	expect(await r.json()).toMatchObject({ status: 'rejected', withdrawn: 1 });
	const kid = (await (await api.get(`/api/agent/drafts/${aKid}`)).json()).draft;
	expect(kid.status).toBe('withdrawn');
	expect(kid.revisions.at(-1).note).toMatch(/project draft was rejected/);
	// A new update can't attach to a rejected project draft.
	expect((await api.post(`/api/agent/drafts/${a}/updates`, { data: { body: 'late' } })).status()).toBe(409);

	const b = (await (await api.post('/api/agent/projects', { data: { name: `Edited ${t}` } })).json()).draft.id;
	const bKid = (await (await api.post(`/api/agent/drafts/${b}/updates`, { data: { body: 'kept' } })).json()).draft.id;
	const saved = await owner.page.request.post(`/api/drafts/${b}`, { data: { action: 'save', edits: { name: `Edited name ${t}` } } });
	expect(saved.ok()).toBeTruthy();
	const list = await (await owner.page.request.get('/api/drafts')).json();
	const view = list.pending.find((d: { id: number }) => d.id === bKid);
	expect(view.projectDraft).toEqual({ id: b, name: `Edited name ${t}` });
	expect((await owner.page.request.post(`/api/drafts/${b}`, { data: { action: 'accept' } })).ok()).toBeTruthy();
	const [p] = await sql<{ id: number }[]>`select id from project where name = ${`Edited name ${t}`}`;
	const after = (await (await api.get(`/api/agent/drafts/${bKid}`)).json()).draft;
	expect(after).toMatchObject({ status: 'pending', projectId: p.id });
	expect((await owner.page.request.post(`/api/drafts/${bKid}`, { data: { action: 'accept' } })).ok()).toBeTruthy();

	// Withdrawing a project draft takes its updates with it.
	const c = (await (await api.post('/api/agent/projects', { data: { name: `Withdrawn ${t}` } })).json()).draft.id;
	const cKid = (await (await api.post(`/api/agent/drafts/${c}/updates`, { data: { body: 'gone' } })).json()).draft.id;
	expect((await api.delete(`/api/agent/drafts/${c}`)).ok()).toBeTruthy();
	expect((await (await api.get(`/api/agent/drafts/${cKid}`)).json()).draft.status).toBe('withdrawn');
	await api.dispose();
});

test('the MCP server lists request_media_upload and returns a working upload ticket', async () => {
	const res = await owner.page.request.post('/api/agent/tokens', { data: { scope: 'projects' } });
	const { token } = await res.json();
	const mcp = await pwRequest.newContext({
		baseURL: hub.testOrigin,
		extraHTTPHeaders: { authorization: `Bearer ${token}`, accept: 'application/json, text/event-stream' }
	});
	const list = await (await mcp.post('/mcp', { data: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })).json();
	const names = list.result.tools.map((x: { name: string }) => x.name);
	expect(names).toContain('request_media_upload');
	const create = list.result.tools.find((x: { name: string }) => x.name === 'create_update_draft');
	expect(Object.keys(create.inputSchema.properties)).toEqual(expect.arrayContaining(['media', 'article', 'projectDraftId']));
	const call = await (
		await mcp.post('/mcp', {
			data: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'request_media_upload', arguments: { filename: 's.png', contentType: 'image/png', size: square.length } } }
		})
	).json();
	expect(call.result.isError).toBe(false);
	const ticket = call.result.structuredContent;
	const put = await mcp.fetch(ticket.upload.url, { method: 'PUT', headers: ticket.upload.headers, data: square });
	expect(put.status()).toBe(200);
	const draft = await (
		await mcp.post('/mcp', {
			data: { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'create_update_draft', arguments: { projectId, body: `From MCP ${t}`, media: [{ url: ticket.url, alt: 'bars' }] } } }
		})
	).json();
	expect(draft.result.isError, JSON.stringify(draft)).toBe(false);
	expect(draft.result.structuredContent.draft.fields.media[0]).toMatchObject({ url: ticket.url, kind: 'image', width: 800, height: 800, alt: 'bars' });
	await mcp.dispose();
});
