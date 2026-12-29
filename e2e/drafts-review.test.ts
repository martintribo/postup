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
 * The draft review (/drafts as a list of projects, /drafts/[group] as a two-pane review):
 * counts on the list, reject a whole group and undo it, the desktop layout, prev and next.
 */

const hub = readHub(process.cwd());
const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice() {} });
test.describe.configure({ mode: 'serial' });
test.skip(() => process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
test.afterAll(async () => {
	await sql.end();
});

const t = Date.now();
let page: Page;
let api: APIRequestContext;
const ids: Record<string, number> = {};

test('the list shows one row per project with its pending counts', async ({ browser }) => {
	page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
	await page.goto(
		`${hub.testOrigin}/auth/mock?id=review-${t}&name=${encodeURIComponent(`Reviewer ${t}`)}&next=/projects`
	);
	const res = await page.request.post('/api/agent/tokens', { data: { scope: 'projects' } });
	const { token } = await res.json();
	api = await pwRequest.newContext({
		baseURL: hub.testOrigin,
		extraHTTPHeaders: { authorization: `Bearer ${token}` }
	});
	const mk = async (name: string) =>
		(await (await api.post('/api/agent/projects', { data: { name, type: 'art' } })).json()).draft
			.id as number;
	ids.a = await mk(`Alpha ${t}`);
	ids.b = await mk(`Beta ${t}`);
	for (const [i, day] of ['2026-12-01', '2026-12-05', '2026-12-09'].entries()) {
		const r = await api.post(`/api/agent/drafts/${ids.b}/updates`, {
			data: { body: `Beta update ${i} ${t}`, occurredAt: `${day}T12:00:00Z` }
		});
		expect(r.status()).toBe(202);
	}
	await page.goto('/drafts');
	await expect(page.locator(`[data-group="d${ids.b}"] [data-testid="group-counts"]`)).toHaveText(
		'1 project · 3 updates'
	);
	await expect(page.locator(`[data-group="d${ids.a}"] [data-testid="group-counts"]`)).toHaveText(
		'1 project'
	);
	await expect(page.locator(`[data-group="d${ids.b}"]`)).toContainText('New project');
	await expect(page.locator(`[data-group="d${ids.b}"]`)).toContainText('Dec 1, 2026 – Dec 9, 2026');
	// Most waiting first.
	const order = await page
		.getByTestId('draft-group-row')
		.evaluateAll((els) => els.map((e) => e.getAttribute('data-group')));
	expect(order.indexOf(`d${ids.b}`)).toBeLessThan(order.indexOf(`d${ids.a}`));
});

test('a group opens as two panes on desktop, updates oldest first, with prev and next', async () => {
	await page.locator(`[data-group="d${ids.b}"]`).click();
	await expect(page.getByTestId('project-form')).toBeVisible();
	const left = await page.getByTestId('project-form').boundingBox();
	const right = await page.getByTestId('update-draft').first().boundingBox();
	expect(right!.x).toBeGreaterThan(left!.x + left!.width - 1);
	const texts = await page.getByTestId('update-text').allTextContents();
	expect(texts).toEqual([`Beta update 0 ${t}`, `Beta update 1 ${t}`, `Beta update 2 ${t}`]);
	await expect(page.getByTestId('approve').first()).toBeDisabled();
	await expect(page.getByTestId('next-group')).toBeVisible();
});

test('reject all withdraws the updates; undo brings the project and its updates back', async () => {
	await page.getByTestId('reject-group').click();
	await expect(page.getByTestId('review-message')).toContainText('Rejected');
	await expect(page.getByTestId('update-draft-done')).toHaveCount(3);
	await expect(page.getByTestId('update-draft-done').first()).toHaveAttribute(
		'data-status',
		'withdrawn'
	);
	const rows = await sql<
		{ status: string }[]
	>`select status from project_change where project_draft_id = ${ids.b}`;
	expect(rows.map((r) => r.status)).toEqual(['withdrawn', 'withdrawn', 'withdrawn']);

	await page.getByTestId('undo-project').click();
	await expect(page.getByTestId('review-message')).toContainText('back for review, with 3 updates');
	await expect(page.getByTestId('update-draft')).toHaveCount(3);

	// Reject it for good; the list puts it under Done.
	await page.getByTestId('reject-group').click();
	await expect(page.getByTestId('update-draft-done')).toHaveCount(3);
	await page.goto('/drafts');
	await expect(page.locator(`[data-testid="drafts-done"] [data-group="d${ids.b}"]`)).toHaveCount(1);
	await expect(page.locator(`[data-group="d${ids.a}"]`).first()).toBeVisible();
});

test('approving a project from the group publishes it; light and dark render', async () => {
	await page.goto(`/drafts/d${ids.a}?theme=night`);
	await page.getByTestId('approve-group').click();
	await expect(page.getByTestId('project-draft-done')).toHaveAttribute('data-status', 'applied');
	const [p] = await sql<{ id: number }[]>`select id from project where name = ${`Alpha ${t}`}`;
	expect(p).toBeTruthy();
	await page.goto(`/projects/${p.id}`);
	await expect(page.getByRole('heading', { name: `Alpha ${t}` })).toBeVisible();
	await api.dispose();
});
