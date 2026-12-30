import { expect, request as pwRequest, test, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readHub } from '../scripts/verify/hub-env.mjs';

/**
 * The draft review on a phone: no tab bar or style pill over the action bar, the project as a
 * short card with Edit, a picture that fails to load drops out of the grid, the note shows in the
 * bar without moving the cards, and finishing a project offers a big Next.
 */

const hub = readHub(process.cwd());
test.describe.configure({ mode: 'serial' });
test.skip(() => process.env.OAUTH_MOCK !== '1', 'needs mock oauth');

const t = Date.now();
const square = readFileSync('e2e/fixtures/media/square.png');
const photo = readFileSync('e2e/fixtures/media/photo-plain.jpg');
let page: Page;
let api: APIRequestContext;
const ids: Record<string, number> = {};
let broken = '';

async function upload(bytes: Buffer, contentType: string): Promise<string> {
	const ticket = await (await api.post('/api/agent/media', { data: { filename: 'f', contentType, size: bytes.length } })).json();
	const put = await api.fetch(ticket.upload.url, { method: 'PUT', headers: ticket.upload.headers, data: bytes });
	expect(put.status()).toBe(200);
	return ticket.url as string;
}

test('a group on a phone: no tab bar, a short project card, Edit opens the form', async ({ browser }) => {
	page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
	await page.goto(`${hub.testOrigin}/auth/mock?id=phone-${t}&name=${encodeURIComponent(`Phone ${t}`)}&next=/projects`);
	const { token } = await (await page.request.post('/api/agent/tokens', { data: { scope: 'projects' } })).json();
	api = await pwRequest.newContext({ baseURL: hub.testOrigin, extraHTTPHeaders: { authorization: `Bearer ${token}` } });
	const mk = async (name: string) =>
		(await (await api.post('/api/agent/projects', { data: { name, type: 'art', shortDescription: 'A tiny game', description: 'Line one.\nLine two.\nLine three.\nLine four.\nLine five.' } })).json()).draft.id as number;
	ids.a = await mk(`Gamma ${t}`);
	ids.b = await mk(`Delta ${t}`);
	broken = await upload(photo, 'image/jpeg');
	const ok = await upload(square, 'image/png');
	const r = await api.post(`/api/agent/drafts/${ids.a}/updates`, {
		data: { body: `Two pictures ${t}`, occurredAt: '2026-12-02T12:00:00Z', media: [{ url: broken }, { url: ok }] }
	});
	expect(r.status()).toBe(202);
	await api.post(`/api/agent/drafts/${ids.a}/updates`, { data: { body: `Second ${t}`, occurredAt: '2026-12-03T12:00:00Z' } });

	// The first picture never loads (a dead link); the second does.
	await page.route((u) => u.href === broken || u.pathname === new URL(broken, hub.testOrigin).pathname, (route) => route.abort());
	await page.goto(`/drafts/d${ids.a}`);
	await expect(page.getByTestId('project-summary')).toBeVisible();
	await expect(page.getByTestId('tabbar')).toHaveCount(0);
	await expect(page.getByTestId('style-switcher')).toHaveCount(0);
	await expect(page.getByTestId('project-form')).toBeHidden();
	await expect(page.getByTestId('project-summary')).toContainText('Art');
	await expect(page.getByTestId('project-summary')).toContainText('A tiny game');
	await expect(page.getByTestId('group-actions')).toBeInViewport();

	await page.getByTestId('edit-project').click();
	await expect(page.getByTestId('project-form')).toBeVisible();
	await expect(page.getByTestId('project-type')).toHaveValue('art');
	await expect(page.getByTestId('project-summary')).toBeHidden();
});

test('a picture that fails to load drops out of the grid', async () => {
	const card = page.getByTestId('update-draft').first();
	await card.scrollIntoViewIfNeeded();
	await expect(card.getByTestId('update-image')).toHaveCount(1);
	await expect(card.locator('.ucm')).toHaveClass(/\bn1\b/);
});

test('approving an update keeps the page still and the note shows in the bar', async () => {
	await page.getByTestId('approve-project').click();
	await expect(page.getByTestId('project-draft-done')).toHaveAttribute('data-status', 'applied');
	const second = page.getByTestId('update-draft').nth(1);
	await second.scrollIntoViewIfNeeded();
	const before = await second.boundingBox();
	await page.getByTestId('approve').first().click();
	await expect(page.getByTestId('review-message')).toContainText('Update approved');
	await expect(page.getByTestId('group-actions').getByTestId('review-message')).toBeVisible();
	// The approved card above collapsed; the one in view did not move down.
	const after = await page.getByTestId('update-draft').first().boundingBox();
	expect(after!.y).toBeLessThanOrEqual(before!.y + 1);
});

test('the last decision in a group offers a big Next to the following project', async () => {
	await page.getByTestId('approve-group').click();
	await expect(page.getByTestId('next-big')).toBeVisible();
	await expect(page.getByTestId('next-big')).toBeInViewport();
	await page.getByTestId('next-big').click();
	// Delta still waits, so Next goes there even though a finished group sorts last.
	await expect(page).toHaveURL(new RegExp(`/drafts/d${ids.b}$`));
	await expect(page.getByTestId('project-summary')).toContainText('A tiny game');
});

test('the list keeps agent tokens folded away', async () => {
	await page.goto('/drafts');
	await expect(page.getByTestId('drafts-tokens')).toBeVisible();
	await expect(page.getByTestId('drafts-tokens')).not.toHaveAttribute('open', '');
	await expect(page.getByTestId('token').first()).toBeHidden();
	await page.getByTestId('drafts-tokens').locator('summary').click();
	await expect(page.getByTestId('token').first()).toBeVisible();
	await api.dispose();
});
