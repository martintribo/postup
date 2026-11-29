import { expect, test } from '@playwright/test';

/**
 * Model flow `registered-visit`, way `joined-chat`, on the final phase:
 * Inbox (Chats) → the postup chat → message options.
 * Activity is the other Inbox tab (catch-up): a join shows up there.
 * Run against a seeded hub:
 *   OAUTH_MOCK=1 FLOW_REPLAY=1 npx playwright test --config=playwright.hub.config.ts
 */
const viewports = [
	{ name: 'phone', width: 390, height: 844 },
	{ name: 'desktop', width: 1280, height: 800 }
] as const;

for (const viewport of viewports) {
	test.describe(viewport.name, () => {
		test.use({ viewport: { width: viewport.width, height: viewport.height } });
		test('joined chat: inbox, activity, chat, message options', async ({ page, browser }) => {
			test.skip(process.env.FLOW_REPLAY !== '1', 'set FLOW_REPLAY=1 against a seeded hub server');
			test.skip(process.env.OAUTH_MOCK !== '1', 'server and runner need OAUTH_MOCK=1');
			const t = Date.now();
			await page.goto(`/auth/mock?id=in-${viewport.name}-${t}&name=Inbox%20Owner`);
			const origin = new URL(page.url()).origin;
			const created = await page.request.post('/api/postups', {
				data: { activity: `inbox-${t}`, placeName: 'Bean Theory', latitude: 33.976, longitude: -118.417, until: '2h' }
			});
			expect(created.ok()).toBeTruthy();
			const made = (await created.json()) as { postup: { id: number } };

			const jctx = await browser.newContext();
			const joiner = await jctx.newPage();
			await joiner.goto(`${origin}/auth/mock?id=jn-${viewport.name}-${t}&name=Ada%20Joiner`);
			await joiner.goto(`${origin}/postups/${made.postup.id}`);
			await joiner.getByTestId('join').click();
			await joiner.getByTestId('open-chat').click();
			await joiner.locator('input[name=body]').fill('By the window');
			await joiner.getByRole('button', { name: 'Send' }).click();
			await expect(joiner.getByText('By the window')).toBeVisible();

			await page.goto('/inbox');
			await expect(page.getByTestId('inbox')).toBeVisible();
			await expect(page.getByRole('tab', { name: 'Chats' })).toHaveAttribute('aria-selected', 'true');
			await page.getByRole('tab', { name: /Activity/ }).click();
			await expect(page.getByTestId('activity')).toBeVisible();
			await expect(page.getByText(/joined your postup/)).toBeVisible();
			await page.getByRole('tab', { name: 'Chats' }).click();
			await expect(page.getByTestId('inbox')).toBeVisible();
			await page.getByTestId('inbox-row').first().click();
			await expect(page.getByTestId('chat')).toBeVisible();
			await expect(page.getByText('By the window')).toBeVisible();
			await expect(page.getByText('Only people in this postup can see this chat.')).toBeVisible();
			await page.getByRole('button', { name: 'Message options' }).click();
			await expect(page.getByTestId('msg-sheet')).toBeVisible();
			await expect(page.getByTestId('msg-sheet').getByText('Copy')).toBeVisible();
			await expect(page.getByTestId('msg-sheet').getByText('Report message')).toBeVisible();
			await expect(page.getByTestId('msg-sheet').getByText('Block sender')).toBeVisible();
			await jctx.close();
		});
	});
}
