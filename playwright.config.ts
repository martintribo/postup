import { defineConfig } from '@playwright/test';
import { readHub, testServerEnv } from './scripts/verify/hub-env.mjs';

const hub = readHub(process.cwd());
process.env.DATABASE_URL = hub.testUrl;
process.env.OAUTH_MOCK = '1';

/** e2e hits the test hub (postup_test on PORT+1000), never the browsing hub. */
export default defineConfig({
	testDir: 'e2e',
	workers: 1,
	use: { baseURL: hub.testOrigin },
	webServer: {
		command: 'bash scripts/hub-test.sh --foreground',
		url: `${hub.testOrigin}/api/session`,
		reuseExistingServer: true,
		timeout: 180000,
		env: testServerEnv(hub)
	}
});
