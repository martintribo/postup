import { defineConfig } from '@playwright/test';
import { readHub, testServerEnv } from './scripts/verify/hub-env.mjs';

const hub = readHub(process.cwd());
process.env.DATABASE_URL = hub.testUrl;
process.env.OAUTH_MOCK = '1';

/** e2e hits the test hub (postup_test on PORT+1000), never the browsing hub. */
// The local Neon HTTP proxy opens and authenticates a connection per query (~250 ms), so a page
// that runs 15 queries takes seconds. Real Neon is far faster; only the budgets change.
const neonHttp = process.env.E2E_DB_DRIVER === 'neon-http';

export default defineConfig({
	testDir: 'e2e',
	workers: 1,
	...(neonHttp ? { timeout: 180_000, expect: { timeout: 30_000 } } : {}),
	use: { baseURL: hub.testOrigin },
	webServer: {
		command: 'bash scripts/hub-test.sh --foreground',
		url: `${hub.testOrigin}/api/session`,
		reuseExistingServer: true,
		timeout: 180000,
		env: testServerEnv(hub)
	}
});
