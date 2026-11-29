import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const e2eDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'e2e');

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

/** Replay against the hub Vite server. Does not build or start a second server. */
export default defineConfig({
	testDir: 'e2e',
	testMatch: flowFiles.filter((name) => fs.existsSync(path.join(e2eDir, name))),
	use: {
		baseURL: process.env.BASE_URL || 'http://127.0.0.1:15018'
	}
});
