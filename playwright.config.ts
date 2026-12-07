import { defineConfig } from '@playwright/test';
import { readHub, testServerEnv } from './scripts/verify/hub-env.mjs';

const hub = readHub(process.cwd());
process.env.DATABASE_URL = hub.testUrl;
process.env.OAUTH_MOCK = '1';
// Run every flow by default: flag-gated tests skip when these are off, which hid half the suite
// from a plain `npm run test:e2e`. Set one to 0 in the shell to test the off state.
for (const flag of ['FLOW_REPLAY', 'PUBLIC_FF_JOIN', 'PUBLIC_FF_CHAT', 'PUBLIC_FF_SHARE_LINKS', 'PUBLIC_FF_PLACES_V2', 'PUBLIC_FF_FEED_HOME']) {
	process.env[flag] ??= '1';
}

/** e2e hits the test hub (postup_test on PORT+1000), never the browsing hub. */
// The local Neon HTTP proxy authenticates every query (~40 ms with the hub's 1-iteration SCRAM hash,
// see scripts/verify/neon-http-proxy.sh), so pages are a little slower than on postgres-js.
const neonHttp = process.env.E2E_DB_DRIVER === 'neon-http';

export default defineConfig({
	testDir: 'e2e',
	workers: 1,
	globalSetup: './e2e/global-setup.ts',
	...(neonHttp ? { timeout: 60_000, expect: { timeout: 10_000 } } : {}),
	use: { baseURL: hub.testOrigin },
	webServer: {
		command: 'bash scripts/hub-test.sh --foreground',
		url: `${hub.testOrigin}/api/session`,
		reuseExistingServer: true,
		timeout: 180000,
		env: testServerEnv(hub)
	}
});
