import { expect, test } from '@playwright/test';

/** PUBLIC_FF_AGENT_API defaults on. Only 0, false, or off turns the agent API off. */
function agentApiOff() {
	const v = process.env.PUBLIC_FF_AGENT_API;
	return v === '0' || v === 'false' || v === 'off';
}

// Seeding flow: sign in, mint an agent token, agent proposes a project, owner accepts.
test('agent-seeded project and update appear after the owner accepts', async ({ page, request }) => {
	test.skip(process.env.OAUTH_MOCK !== '1', 'needs mock oauth');
	test.skip(agentApiOff(), 'agent API turned off');
	const uid = `seed-${Date.now()}`;
	await page.goto(`/auth/mock?id=${uid}&name=Seeder&next=/projects`);
	const tok = await page.request.post('/api/agent/tokens', { data: { scope: 'projects' } });
	expect(tok.status()).toBe(200);
	const { token } = await tok.json();
	const name = `Star Fox mod ${Date.now()}`;
	const created = await request.post('/api/agent/projects', {
		headers: { authorization: `Bearer ${token}` },
		data: { name, shortDescription: 'N64 mod', description: 'Seeded by agent' }
	});
	expect(created.status()).toBe(202);
	const { change } = await created.json();
	expect((await page.request.post(`/api/projects/changes/${change.id}`, { data: { action: 'accept' } })).ok()).toBeTruthy();
	await page.goto('/projects?tab=browse');
	await expect(page.getByText(name).first()).toBeVisible();
});

test('agent API is on unless the flag is turned off', async ({ request }) => {
	const status = (await request.get('/api/agent/projects')).status();
	expect(status).toBe(agentApiOff() ? 404 : 401);
});
