import { expect, test } from '@playwright/test';

/** /drafts is also where agent tokens and MCP connections live, so it is always reachable when signed in. */
test('the Drafts link shows for a signed-in user with no drafts, and not when signed out', async ({
	page,
	browser
}) => {
	test.skip(process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
	await page.goto('/projects');
	await expect(page.getByTestId('rail')).toBeVisible();
	await expect(page.getByTestId('rail-drafts')).toHaveCount(0);
	await expect(page.getByTestId('drafts-link')).toHaveCount(0);

	await page.goto(`/auth/mock?id=nav-${Date.now()}&name=Nav%20Person&next=/projects`);
	await expect(page.getByTestId('rail-drafts')).toHaveText('Drafts');
	await expect(page.getByTestId('drafts-badge')).toHaveCount(0);
	await page.getByTestId('rail-drafts').click();
	await expect(page).toHaveURL(/\/drafts$/);
	await expect(page.getByTestId('drafts-empty')).toBeVisible();

	// Phones have no rail: the Projects page links to Drafts & agents.
	const phone = await browser.newContext({
		viewport: { width: 390, height: 844 },
		storageState: await page.context().storageState()
	});
	const p = await phone.newPage();
	await p.goto(page.url().replace('/drafts', '/projects'));
	await expect(p.getByTestId('drafts-link')).toBeVisible();
	await p.getByTestId('drafts-link').click();
	await expect(p).toHaveURL(/\/drafts$/);
	await phone.close();
});
