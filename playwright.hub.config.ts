import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import { readHub, testServerEnv } from './scripts/verify/hub-env.mjs';

const e2eDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'e2e');
const hub = readHub(process.cwd());
process.env.DATABASE_URL = hub.testUrl;
process.env.OAUTH_MOCK = '1';

/** Named flows. A file that is not on this branch yet is skipped, not a failure. */
const flowFiles = [
	'first-visit.test.ts',
	'inbox-flow.test.ts',
	'settings-notify-flow.test.ts',
	'postup-join-flow.test.ts',
	'post-host-flow.test.ts',
	'project-builder.test.ts',
	'home-cafe.test.ts'
];

/** FLOW_REPLAY against the test hub. Does not use the browsing database. */
export default defineConfig({
	testDir: 'e2e',
	workers: 1,
	testMatch: flowFiles.filter((name) => fs.existsSync(path.join(e2eDir, name))),
	use: {
		baseURL: hub.testOrigin
	},
	webServer: {
		command: 'bash scripts/hub-test.sh --foreground',
		url: `${hub.testOrigin}/api/session`,
		reuseExistingServer: true,
		timeout: 180000,
		env: testServerEnv(hub)
	}
});
