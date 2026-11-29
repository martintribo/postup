import { defineConfig } from '@playwright/test';

/** Replay against the hub Vite server. Does not build or start a second server. */
export default defineConfig({
	testDir: 'e2e',
	testMatch: ['first-visit.test.ts', 'postup-join-flow.test.ts', 'post-host-flow.test.ts', 'project-builder.test.ts'],
	use: {
		baseURL: process.env.BASE_URL || 'http://127.0.0.1:15018'
	}
});
